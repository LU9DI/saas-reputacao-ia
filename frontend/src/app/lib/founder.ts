// Identidade pública do fundador e contato corporativo, fonte única para
// schema (Person/Organization), byline dos artigos e páginas /sobre e /contato.
// Só dados públicos confirmados pelo próprio fundador; sem telefone nem CNPJ.
export const CONTACT_EMAIL = 'contato@filtraai.com';

export const FOUNDER = {
  '@type': 'Person',
  '@id': 'https://filtraai.com/sobre#lucas-bessa-de-araujo',
  name: 'Lucas Bessa de Araujo',
  jobTitle: 'Fundador',
  url: 'https://filtraai.com/sobre',
  email: CONTACT_EMAIL,
  worksFor: {
    '@type': 'Organization',
    '@id': 'https://filtraai.com/#organization',
    name: 'Filtra.AI',
    url: 'https://filtraai.com',
  },
} as const;
