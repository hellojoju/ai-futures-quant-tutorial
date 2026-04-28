const fs = require('fs');
const path = require('path');

const BASE_DIR = path.join(__dirname, 'public/js');

function updateFile(relativePath, replacerFunc) {
  const filePath = path.join(BASE_DIR, relativePath);
  if (!fs.existsSync(filePath)) return;
  const originalContent = fs.readFileSync(filePath, 'utf8');
  const content = replacerFunc(originalContent);
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`[成功] 已修复: ${relativePath}`);
  }
}

// 1. 修复老王办公室场景 (添加并发锁)
function fixMentorOffice() {
  updateFile('scenes/mentor-office-scene.js', (code) => {
    const target = `  async onObjectClick(obj) {\n    switch (obj.action) {\n      case 'talk':`;
    const replacement = `  async onObjectClick(obj) {\n    if (this.isProcessing) return;\n    this.isProcessing = true;\n    try {\n      switch (obj.action) {\n        case 'talk':`;
    if (code.includes(target)) {
      code = code.replace(target, replacement);
      const endTarget = `        window.GameUI.showToast('老王的沙发很舒服，但现在不是休息的时候。');\n        break;\n    }\n  }`;
      const endReplacement = `        window.GameUI.showToast('老王的沙发很舒服，但现在不是休息的时候。');\n        break;\n      }\n    } finally {\n      this.isProcessing = false;\n    }\n  }`;
      code = code.replace(endTarget, endReplacement);
    }
    return code;
  });
}

// 2. 修复电话对话框组件 (添加阻止冒泡和并发锁)
function fixPhoneDialog() {
  updateFile('components/phone-dialog.js', (code) => {
    const btnEventTarget = `btn.addEventListener('click', () => {\n        const action = btn.dataset.action;`;
    const btnEventReplacement = `btn.addEventListener('click', (e) => {\n        e.stopPropagation();\n        if (this.isProcessing) return;\n        const action = btn.dataset.action;`;
    code = code.replace(btnEventTarget, btnEventReplacement);

    const overlayEventTarget = `overlay.addEventListener('click', (e) => {\n      if (e.target === overlay) {`;
    const overlayEventReplacement = `overlay.addEventListener('click', (e) => {\n      e.stopPropagation();\n      if (e.target === overlay) {`;
    code = code.replace(overlayEventTarget, overlayEventReplacement);

    const actionTarget = `  async handleAction(action) {\n    this.hide();\n\n    switch (action) {`;
    const actionReplacement = `  async handleAction(action) {\n    if (this.isProcessing) return;\n    this.isProcessing = true;\n    try {\n      this.hide();\n\n      switch (action) {`;
      
    if (code.includes(actionTarget)) {
      code = code.replace(actionTarget, actionReplacement);
      const actionEndTarget = `      case 'question':\n        this.handleQuestion();\n        break;\n    }\n  }`;
      const actionEndReplacement = `      case 'question':\n        this.handleQuestion();\n        break;\n      }\n    } finally {\n      this.isProcessing = false;\n    }\n  }`;
      code = code.replace(actionEndTarget, actionEndReplacement);
    }
    return code;
  });
}

// 3. 修复散户区场景 (添加阻止冒泡和并发锁)
function fixRetailScene() {
  updateFile('scenes/retail-scene.js', (code) => {
    const btnTarget = `btn.addEventListener('click', () => this.handleChoice(index));`;
    const btnReplacement = `btn.addEventListener('click', (e) => { e.stopPropagation(); this.handleChoice(index); });`;
    code = code.replace(btnTarget, btnReplacement);

    const objClickTarget = `  async onObjectClick(obj) {\n    if (this.sceneConfig) {`;
    const objClickReplacement = `  async onObjectClick(obj) {\n    if (this.isProcessing) return;\n    this.isProcessing = true;\n    try {\n      if (this.sceneConfig) {`;
      
    if (code.includes(objClickTarget)) {
      code = code.replace(objClickTarget, objClickReplacement);
      const objClickEndRegex = /(\s*console\.error\('获取动态聊天失败', e\);\s*\}\s*\}\s*)\}/;
      code = code.replace(objClickEndRegex, `$1  } finally {\n      this.isProcessing = false;\n    }\n  }`);
    }

    const choiceTarget = `  async handleChoice(choiceIndex) {\n    if (!this.sceneConfig || !this.sceneConfig.choices[choiceIndex]) return;`;
    const choiceReplacement = `  async handleChoice(choiceIndex) {\n    if (this.isProcessing) return;\n    this.isProcessing = true;\n    try {\n      if (!this.sceneConfig || !this.sceneConfig.choices[choiceIndex]) return;`;
      
    if (code.includes(choiceTarget)) {
      code = code.replace(choiceTarget, choiceReplacement);
      const choiceEndTarget = `    } else {\n      this.showChoicePanel();\n    }\n  }`;
      const choiceEndReplacement = `    } else {\n      this.showChoicePanel();\n    }\n    } finally {\n      this.isProcessing = false;\n    }\n  }`;
      code = code.replace(choiceEndTarget, choiceEndReplacement);
    }
    return code;
  });
}

// 4. 修复交易所大厅场景 (添加阻止冒泡和并发锁)
function fixExchangeScene() {
  updateFile('scenes/exchange-scene.js', (code) => {
    const btnTarget = `btn.addEventListener('click', () => this.handleChoice(index));`;
    const btnReplacement = `btn.addEventListener('click', (e) => { e.stopPropagation(); this.handleChoice(index); });`;
    code = code.replace(btnTarget, btnReplacement);

    const objClickTarget = `  onObjectClick(obj) {\n    this.handleChoice(obj.choiceIndex);\n  }`;
    const objClickReplacement = `  async onObjectClick(obj) {\n    if (this.isProcessing) return;\n    this.isProcessing = true;\n    try {\n      await this.handleChoice(obj.choiceIndex);\n    } finally {\n      this.isProcessing = false;\n    }\n  }`;
    code = code.replace(objClickTarget, objClickReplacement);

    const choiceTarget = `  async handleChoice(choiceIndex) {\n    if (!this.sceneConfig || !this.sceneConfig.choices[choiceIndex]) return;`;
    const choiceReplacement = `  async handleChoice(choiceIndex) {\n    if (this.isProcessing) return;\n    this.isProcessing = true;\n    try {\n      if (!this.sceneConfig || !this.sceneConfig.choices[choiceIndex]) return;`;
      
    if (code.includes(choiceTarget)) {
      code = code.replace(choiceTarget, choiceReplacement);
      const choiceEndTarget = `    } else {\n      // 刷新面板，标记已探索\n      this.showChoicePanel();\n    }\n  }`;
      const choiceEndReplacement = `    } else {\n      // 刷新面板，标记已探索\n      this.showChoicePanel();\n    }\n    } finally {\n      this.isProcessing = false;\n    }\n  }`;
      code = code.replace(choiceEndTarget, choiceEndReplacement);
    }
    return code;
  });
}

fixMentorOffice();
fixPhoneDialog();
fixRetailScene();
fixExchangeScene();
