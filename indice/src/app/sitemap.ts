import type { MetadataRoute } from 'next';
import { itensDoShard, nomesShards } from '@/lib/caminhos';
import { urlAbsoluta } from '@/lib/seo';

// Shards menores reduzem o risco de timeout/502 em crawlers e proxies. O protocolo permite
// até 50 mil URLs/50 MB; 10 mil URLs por arquivo dá margem operacional adicional.
export const POR_ARQUIVO = 10000;

export async function generateSitemaps() {
  return nomesShards(POR_ARQUIVO).map((id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = await props.id;
  return itensDoShard(id, POR_ARQUIVO).map(({ caminho, lastmod }) => ({
    url: urlAbsoluta(caminho),
    lastModified: new Date(lastmod),
  }));
}
