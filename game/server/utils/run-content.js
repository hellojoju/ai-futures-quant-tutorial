const fs = require('fs');
const path = require('path');

function readJson(relativePath) {
  const fullPath = path.join(__dirname, '..', '..', relativePath);
  const content = fs.readFileSync(fullPath, 'utf-8');
  return JSON.parse(content);
}

function loadCards() {
  return readJson('data/cards.json');
}

function loadContracts() {
  return readJson('data/contracts.json');
}

module.exports = {
  loadCards,
  loadContracts
};
