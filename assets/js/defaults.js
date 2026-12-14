/* Default content for sections added after first install (used when content.json lacks them) */
window.DEFAULTS = {
  military: {
    intro: "The People's Liberation Army is the armed force of the Republic, under the leadership and command of the Central Military Commission.",
    enlistLink: '',
    units: [],
    command: [
      { id: 'c1', level: '1', title: 'Chairman of the Central Military Commission', titleZh: '中央军事委员会主席', name: 'Vacant', roblox: '', discord: '', image: '' },
      { id: 'c2', level: '2', title: 'Vice Chairman of the Central Military Commission', titleZh: '中央军事委员会副主席', name: 'Vacant', roblox: '', discord: '', image: '' },
      { id: 'c3', level: '2', title: 'Vice Chairman of the Central Military Commission', titleZh: '中央军事委员会副主席', name: 'Vacant', roblox: '', discord: '', image: '' },
      { id: 'c4', level: '3', title: 'Minister of National Defense', titleZh: '国防部部长', name: 'Vacant', roblox: '', discord: '', image: '' },
      { id: 'c5', level: '3', title: 'Chief of the Joint Staff Department', titleZh: '联合参谋部参谋长', name: 'Vacant', roblox: '', discord: '', image: '' },
      { id: 'c6', level: '3', title: 'Director of the Political Work Department', titleZh: '政治工作部主任', name: 'Vacant', roblox: '', discord: '', image: '' }
    ],
    branches: [
      { id: 'plaa', type: 'Service', name: "People's Liberation Army Ground Force", nameZh: '中国人民解放军陆军', abbr: 'PLAGF', color: '#3B5B3F', summary: 'Land operations.' },
      { id: 'plan', type: 'Service', name: "People's Liberation Army Navy", nameZh: '中国人民解放军海军', abbr: 'PLAN', color: '#1D3A66', summary: 'Maritime operations.' },
      { id: 'plaaf', type: 'Service', name: "People's Liberation Army Air Force", nameZh: '中国人民解放军空军', abbr: 'PLAAF', color: '#3A6EA5', summary: 'Air operations and air defense.' },
      { id: 'plarf', type: 'Service', name: "People's Liberation Army Rocket Force", nameZh: '中国人民解放军火箭军', abbr: 'PLARF', color: '#7A1F24', summary: 'Strategic missile forces.' },
      { id: 'plaasf', type: 'Arm', name: "People's Liberation Army Aerospace Force", nameZh: '中国人民解放军军事航天部队', abbr: 'PLAASF', color: '#1E2540', summary: 'Space operations.' },
      { id: 'placsf', type: 'Arm', name: "People's Liberation Army Cyberspace Force", nameZh: '中国人民解放军网络空间部队', abbr: 'PLACSF', color: '#1F4A4E', summary: 'Cyberspace operations.' },
      { id: 'plaisf', type: 'Arm', name: "People's Liberation Army Information Support Force", nameZh: '中国人民解放军信息支援部队', abbr: 'PLAISF', color: '#463C6E', summary: 'Communications and information networks.' },
      { id: 'plajlsf', type: 'Arm', name: "People's Liberation Army Joint Logistic Support Force", nameZh: '中国人民解放军联勤保障部队', abbr: 'PLAJLSF', color: '#7C6026', summary: 'Joint logistics and support.' },
      { id: 'pap', type: 'Armed Police', name: "People's Armed Police", nameZh: '中国人民武装警察部队', abbr: 'PAP', color: '#2F4A3A', summary: 'Internal security, maritime law enforcement and emergency rescue.' }
    ].map((b) => Object.assign({
      motto: '', founded: '', body: '', banner: '', emblem: '', discord: '', robloxGroup: '', enlistLink: '',
      leaders: [
        { title: 'Commander', titleZh: '司令员', name: 'Vacant', roblox: '', discord: '', image: '' },
        { title: 'Political Commissar', titleZh: '政治委员', name: 'Vacant', roblox: '', discord: '', image: '' },
        { title: 'Chief of Staff', titleZh: '参谋长', name: 'Vacant', roblox: '', discord: '', image: '' }
      ],
      gallery: []
    }, b))
  }
};
