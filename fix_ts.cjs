const fs = require('fs');
const files = [
  'src/screens/MilestonesScreen.tsx',
  'src/screens/ReportsScreen.tsx',
  'src/screens/TimelineOptimizerScreen.tsx'
];

files.forEach(f => {
    let content = fs.readFileSync(f, 'utf8');
    if (!content.includes('useAuth')) {
        content = `import { useAuth } from "../contexts/AuthContext";\n` + content;
    }
    if (!content.includes('const { user } = useAuth()')) {
        content = content.replace(/export default function [a-zA-Z]+\(\) \{/, match => match + '\n    const { user } = useAuth();');
    }
    fs.writeFileSync(f, content);
});
