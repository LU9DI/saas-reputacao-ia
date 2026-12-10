import type { Metadata, Viewport } from 'next';
import '../globals.css';
import { PaisLayout, metadataLayoutPais } from '@/components/PaisPaginas';

export function generateMetadata(): Metadata {
  return metadataLayoutPais('ie');
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#000000' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PaisLayout codigo="ie">{children}</PaisLayout>;
}
