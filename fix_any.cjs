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

    if (content.includes('doc.data() }')) {
        content = content.replace(/doc\.data\(\) \}\)/g, "doc.data() } as any)");
        changed = true;
    }
    if (content.match(/doc\.data\(\)\s*\}\)/)) {
        content = content.replace(/doc\.data\(\)\s*\}\)/g, "doc.data() } as any)");
        changed = true;
    }

    if (content.includes('d.data() }')) {
        content = content.replace(/d\.data\(\) \}\)/g, "d.data() } as any)");
        changed = true;
    }
    if (content.match(/d\.data\(\)\s*\}\)/)) {
        content = content.replace(/d\.data\(\)\s*\}\)/g, "d.data() } as any)");
        changed = true;
    }

    if (changed) {
        fs.writeFileSync(file, content);
        console.log("Updated ANY", file);
    }
});
