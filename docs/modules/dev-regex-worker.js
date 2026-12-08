self.onmessage = event => {
  try {
    const {text, pattern, flags} = event.data;
    if (typeof text !== 'string' || typeof pattern !== 'string' || typeof flags !== 'string') throw new Error('Dữ liệu Regex không hợp lệ.');
    if (!/^[dgimsuvy]*$/.test(flags) || new Set(flags).size !== flags.length) throw new Error('Flags không hợp lệ hoặc bị lặp.');
    const regex = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
    const matches = []; let match;
    while ((match = regex.exec(text)) !== null && matches.length < 1000) {
      matches.push({index:match.index, match:match[0], groups:match.slice(1), namedGroups:match.groups || null});
      if (match[0] === '') { const code=text.codePointAt(regex.lastIndex); regex.lastIndex += (regex.unicode || regex.unicodeSets) && code>0xffff ? 2 : 1; }
    }
    self.postMessage({count:matches.length,truncated:matches.length===1000,matches});
  } catch (error) { self.postMessage({error:error.message}); }
};
