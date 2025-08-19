const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'apps', 'web', 'src', 'components', 'resume-builder-form.tsx');

try {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Replace escaped quotes with normal quotes
  content = content.replace(/\\"/g, '"');
  
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Successfully fixed escaped quotes in resume-builder-form.tsx');
} catch (error) {
  console.error('Error:', error.message);
}
