// Itch project slugs identify the editions used in the seven existing gameplay clips.
const featuredSlugs = new Map([
  ['Poke Night', 'pokenight'],
  ['Time Assassin', 'ta'],
  ['Cogitation Walker', 'cw'],
  ['Dominos', 'dominosupgrade'],
  ['Nothing Wrong', 'nothingwrong'],
  ['Tower Defense', 'underpoweredphobia'],
  ['Monster Alchemist', 'monsteralchemist']
]);

export function createTowerCatalog(clips, projects) {
  const remaining = new Map(projects.map(project => {
    const slug = new URL(project.url).pathname.split('/').filter(Boolean).pop();
    return [slug, project];
  }));
  const featured = clips.map(clip => {
    const slug = featuredSlugs.get(clip.name);
    const project = remaining.get(slug);
    if (!project) return clip;
    remaining.delete(slug);
    return {...project, ...clip, itchName: project.name};
  });
  return [...featured, ...remaining.values()];
}
