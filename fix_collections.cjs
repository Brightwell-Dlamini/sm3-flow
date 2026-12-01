const fs = require('fs');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
        file = dir + '/' + file;
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) { 
            results = results.concat(walk(file));
        } else { 
            if(file.endsWith('.tsx') || file.endsWith('.ts')) results.push(file);
        }
    });
    return results;
}

const files = walk(__dirname + '/src');

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let changed = false;

    if (content.includes('collection(db,')) {
        content = content.replace(/collection\(db,\s*['"]([a-zA-Z0-9_-]+)['"]\)/g, "collection(db, 'organizations', user!.orgCode, '$1')");
        changed = true;
    }
    
    if (content.includes('doc(db,')) {
        content = content.replace(/doc\(db,\s*['"]([a-zA-Z0-9_-]+)['"],/g, (match, p1) => {
            if (p1 === 'organizations' || p1 === 'users') return match;
            return `doc(db, 'organizations', user!.orgCode, '${p1}',`;
        });
        changed = true;
    }

    if (changed) {
        fs.writeFileSync(file, content);
        console.log("Updated", file);
    }
});
