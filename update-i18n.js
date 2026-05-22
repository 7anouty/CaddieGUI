const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');
const i18nDir = path.join(srcDir, 'i18n');

function getAllFiles(dirPath, arrayOfFiles) {
  files = fs.readdirSync(dirPath);
  arrayOfFiles = arrayOfFiles || [];
  files.forEach(function(file) {
    if (fs.statSync(dirPath + "/" + file).isDirectory()) {
      arrayOfFiles = getAllFiles(dirPath + "/" + file, arrayOfFiles);
    } else {
      if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        arrayOfFiles.push(path.join(dirPath, "/", file));
      }
    }
  });
  return arrayOfFiles;
}

const allFiles = getAllFiles(srcDir);
const keysFound = new Set();
const regex = /t\(['"`]([a-zA-Z0-9_\.]+)['"`](,|\))/g;

allFiles.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  let match;
  while ((match = regex.exec(content)) !== null) {
    keysFound.add(match[1]);
  }
});

console.log("Keys found in code:", keysFound.size);

['en.ts', 'fr.ts', 'ar.ts'].forEach(langFile => {
  const filePath = path.join(i18nDir, langFile);
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Extract existing keys to see what is missing
  const existingKeys = new Set();
  const existingRegex = /"([a-zA-Z0-9_\.]+)":/g;
  let match;
  while ((match = existingRegex.exec(content)) !== null) {
    existingKeys.add(match[1]);
  }

  const missingKeys = [];
  keysFound.forEach(k => {
    if (!existingKeys.has(k) && !k.includes('${')) {
      missingKeys.push(k);
    }
  });

  if (missingKeys.length > 0) {
    console.log(`Missing in ${langFile}:`, missingKeys);
    
    // Append missing keys before the last closing brace
    const appendStr = missingKeys.map(k => `  "${k}": "${k}",`).join('\n');
    content = content.replace(/};\s*$/, `${appendStr}\n};\n`);
    
    fs.writeFileSync(filePath, content);
    console.log(`Updated ${langFile}`);
  } else {
    console.log(`No missing keys in ${langFile}`);
  }
});
