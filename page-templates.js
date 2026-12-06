export const pageDesigns = new Map([
  ['paper-lace', { title: '粉底纸蕾丝', icon: '✿' }],
  ['woven-lace', { title: '奶油黄织花', icon: '✿' }],
  ['zine', { title: '淡紫星星', icon: '★' }],
  ['pass', { title: '粉色星票', icon: '✦' }],
  ['garden', { title: '点阵花笺', icon: '✿' }],
  ['grid', { title: '雾蓝纸', icon: '◇' }],
  ['moon', { title: '鼠尾草月牙', icon: '☾' }],
  ['plain', { title: '奶油素纸', icon: '□' }]
]);

const writingLayouts = [
  ['blank', { title: '空白' }],
  ['ruled', { title: '横线', ruling: 'lines' }],
  ['squared', { title: '方格', ruling: 'grid' }],
  ['dotted', { title: '点格', ruling: 'dots' }]
];

const planners = [
  ['day-plan', {
    title: '日计划', design: 'day',
    fields: [['时间安排', '', 6], ['待办', '', 3], ['备注', '', 2]]
  }],
  ['week-plan', {
    title: '周计划', design: 'week',
    fields: ['周一', '周二', '周三', '周四', '周五', '周六', '周日', '备注'].map(label => [label, '', 3])
  }],
  ['month-plan', {
    title: '月计划', design: 'month',
    fields: [['上旬', '', 4], ['中旬', '', 4], ['下旬', '', 4], ['日期备忘', '', 3]]
  }]
];

export const selectableLayouts = new Map([...writingLayouts, ...planners]);

// Existing notes keep their original layout when reopened.
const previousPages = [
  ['free-zine', { title: '淡紫星星纸', design: 'zine', ruling: 'lines' }],
  ['free-pass', { title: '粉色星票', design: 'pass', ruling: 'dot-lines' }],
  ['free-garden', { title: '点阵花笺', design: 'garden' }],
  ['free-grid', { title: '雾蓝方格', design: 'grid', ruling: 'grid' }],
  ['free-moon', { title: '月牙点格', design: 'moon', ruling: 'dots' }],
  ['free-plain', { title: '奶油素纸', design: 'plain' }],
  ['zine', {
    title: '星星小志', design: 'zine',
    fields: [
      ['今天的头条', '如果今天只登一件事，会是哪一件？', 6],
      ['出场的人或事', '谁或什么让这一页有了故事？', 2],
      ['想留下的一句话', '一句对话，或一句心里话。', 2]
    ]
  }],
  ['pass', {
    title: '今日通行证', design: 'pass',
    fields: [
      ['今日定格', '用几句话描述今天最想定格的画面。', 5],
      ['签发地点', '今天在哪里？', 1],
      ['心情盖章', '给此刻的心情起个名字。', 1],
      ['署名', '今天的我', 1]
    ]
  }],
  ['garden', {
    title: '一页花笺', design: 'garden',
    fields: [
      ['今天想收下的小事', '从一个细节写起。', 4],
      ['它让我感觉', '那一刻心里是什么样子？', 2],
      ['想留到明天的念头', '留一句想再读的话给自己。', 2]
    ]
  }]
];

export const pageLayouts = new Map([...selectableLayouts, ...previousPages]);

export function writePageFields(layout, values = []) {
  return layout.fields.map(([label], index) => {
    const value = (values[index] ?? '').replace(/^\\*## /gm, match => '\\' + match);
    return `## ${label}\n${value}`;
  }).join('\n\n');
}

export function readPageFields(layout, content) {
  // Keep the body as Markdown so the classic editor and exports can read it.
  const sections = content.split(/\n\n(?=## )/);
  const headings = layout.fields.map(([label]) => `## ${label}\n`);
  if (sections.length !== headings.length || headings.some((heading, index) => !sections[index].startsWith(heading))) return null;
  return sections.map((section, index) => section.slice(headings[index].length).replace(/^\\(?=\\*## )/gm, ''));
}
