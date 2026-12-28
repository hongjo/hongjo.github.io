// Search terms are indexed with the record. The same index serves both languages.
const vocabulary = [
  [/crack|균열/i, 'crack 균열'],
  [/segmentation|분할/i, 'segmentation 분할'],
  [/safety|안전/i, 'safety 안전'],
  [/construction|건설/i, 'construction 건설'],
  [/underwater|수중/i, 'underwater 수중'],
  [/3d|3차원/i, '3D 3차원'],
  [/reconstruction|재구성/i, 'reconstruction 재구성'],
  [/bridge|교량/i, 'bridge 교량'],
  [/levee|embankment|제방/i, 'levee 제방'],
  [/pavement|도로포장/i, 'pavement 도로포장'],
  [/retrieval|검색/i, 'retrieval 검색'],
  [/retrieval[ -]augmented|\bRAG\b|검색 증강|retrieval optimization for construction documents/i, 'RAG retrieval augmented generation retrieval-augmented 검색 증강 생성 검색증강생성'],
  [/large (?:vision[- ])?language model|\bLLMs?\b|대규모 언어/i, 'LLM large language model 대형 언어 모델 대규모 언어모델'],
  [/vision[- ]language|\bL?VLMs?\b/i, 'VLM LVLM vision language vision-language 시각 언어 모델 비전언어모델'],
  [/multimodal|\bLMM\b|멀티모달/i, 'LMM multimodal 멀티모달'],
  [/\bagents?\b|에이전트/i, 'agent agentic 에이전트'],
  [/multi[- ]agent|멀티 에이전트/i, 'multi-agent multi agent 멀티 에이전트 다중에이전트']
];
export function keywords(paper) {
  return [...(paper.keywords || []), ...vocabulary.filter(([rule]) => rule.test(paper.title)).map(([, words]) => words)].join(' ');
}
export function topicTags(paper) {
  if (Array.isArray(paper.topics)) return paper.topics.join(',');
  const title = paper.title.toLowerCase();
  return Object.entries({
    vision: /vision|image|crack|detection|segmentation|visual|영상|분할|탐지/,
    sensing: /3d|reconstruction|photogram|sonar|underwater|3차원|수중/,
    physics: /physics|diffusion|levee|embankment|pore pressure|제방/,
    agents: /language model|retrieval.augmented|\bagents?\b|construction documents|\brag\b|multimodal model|에이전트|생성형|검색|\blmm\b/,
    safety: /economic|cost|financial|safety|risk|안전|위험/
  }).filter(([, rule]) => rule.test(title)).map(([name]) => name).join(',');
}

export const categoryOf = post => post.category || (post.slug.startsWith('research-writing-') ? 'guide' :
  post.slug === 'vision-based-safety' ? 'news' : 'research');

export function newsFeed(language, read, journals, url) {
  const ko = language === 'ko';
  const records = read(language, 'main').news.items.map(item => ({
    ...item, href: item.link ? url(language, item.link) : ''
  }));
  function add(item, date, title, description, href) {
    if (!date || item.news === false) return;
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(date)) throw Error('Invalid news date: ' + date);
    records.push({ date: date.replaceAll('-', '.'), title, description, href });
  }
  read(language, 'album').albums.forEach((album, i) => {
    add(album, album.date, album.title, album.description.split(' · ').slice(1).join(' · ') || album.description, url(language,'album')+'#album-'+i);
  });
  for (const post of read(language,'blog').posts) {
    if (categoryOf(post) !== 'guide' && post.date >= '2026-09-01')
      add(post, post.date, post.title, post.subtitle || '', url(language,'blog/'+post.slug));
  }
  for (const project of read(language, 'projects').projects)
    add(project, project.newsDate, project.title, project.funding, url(language,'projects') + (project.id ? '#'+project.id : ''));
  for (const paper of journals)
    add(paper, paper.newsDate || paper.published_date, paper.title, paper.journal, paper.url || (paper.doi ? 'https://doi.org/'+paper.doi : url(language,'publications')));
  for (const group of read(language,'members').categories)
    for (const member of group.members)
      add(member, member.newsDate, ko ? member.name+' 연구실 합류' : member.name+' joins the lab', member.role, url(language,'members'));
  return records.sort((a,b) => b.date.localeCompare(a.date));
}
