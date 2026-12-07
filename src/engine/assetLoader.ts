import type { AssetRegistry, ImageAsset } from '../types/assets';
import { DEMO_CAMPAIGN } from '../config/defaultCampaign';

const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
export async function loadImageFromFile(file: Blob, name: string): Promise<ImageAsset> {
  if (!imageTypes.includes(file.type) && !(file.type === '' && /\.(png|jpe?g|webp|svg)$/i.test(name))) {
    throw new Error('Choisissez une image PNG, JPG, WebP ou SVG.');
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error();
    return { image, name, url };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`Image illisible · ${name}`);
  }
}

export function disposeAssets(registry: AssetRegistry) {
  for (const asset of Object.values(registry.images)) if (asset) URL.revokeObjectURL(asset.url);
  for (const asset of Object.values(registry.fonts)) if (asset) document.fonts.delete(asset.face);
}

const demoArtwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1600" viewBox="0 0 1600 1600">
<defs>
 <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M64 0H0V64" fill="none" stroke="#f8eadd" opacity=".18" stroke-width="2"/></pattern>
 <pattern id="stripes" width="23" height="23" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><path d="M0 0V23" stroke="#ffd060" stroke-width="8"/></pattern>
</defs>
<path fill="#13243a" d="M0 0H1600V1600H0z"/><path fill="url(#grid)" d="M0 0H1600V1600H0z"/>
<path fill="#287c83" d="M0 670 1040 1600H0z"/><path fill="#2c5469" d="M1295 0H1600V1600H930z"/>
<circle cx="783" cy="556" r="457" fill="none" stroke="#f9edda" stroke-width="3"/>
<circle cx="783" cy="556" r="357" fill="none" stroke="#f9edda" stroke-width="3" opacity=".52"/>
<circle cx="812" cy="498" r="275" fill="#ff735b"/><path d="M537 498A275 275 0 0 0 1087 498Z" fill="#ffd060"/>
<path d="M310 1010 1240 240l250 238-923 773z" fill="#69ded0"/>
<path d="M310 1010 1240 240l114 108-920 773z" fill="#f3eadc"/>
<path d="M222 1310H1014a396 396 0 0 0-792 0z" fill="#ff735b"/>
<path d="M1015 767h470v470h-470z" fill="url(#stripes)" opacity=".8"/>
<path d="M1320 152h126m-63-63v126M130 430h106m-53-53v106M1350 1390h140m-70-70v140" stroke="#f9edda" stroke-width="5"/>
<circle cx="1096" cy="1136" r="87" fill="#13243a" stroke="#f9edda" stroke-width="4"/>
</svg>`;

function demoLogo(color: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="200">
<g fill="${color}">
<path d="M17 112a65 65 0 0 1 130 0h-20a45 45 0 0 0-90 0zM17 122h130v12H17zM17 145h130v8H17z"/>
<text x="167" y="106" font-size="55" font-weight="800" font-family="sans-serif" letter-spacing="3">HORIZON</text>
<text x="171" y="152" font-size="35" font-weight="700" font-family="sans-serif" letter-spacing="7">// 27</text>
</g></svg>`;
}

export async function initDemoAssets(): Promise<AssetRegistry> {
  const svg = (source: string, name: string) => loadImageFromFile(new Blob([source], { type: 'image/svg+xml' }), name);
  const { assetsMeta } = DEMO_CAMPAIGN;
  const images = await Promise.allSettled([
    svg(demoArtwork, assetsMeta.artworkName),
    svg(demoLogo('#13243A'), assetsMeta.logoForLightBgName!),
    svg(demoLogo('#F9F4EB'), assetsMeta.logoForDarkBgName!),
  ]);
  if (images.some(entry => entry.status === 'rejected')) {
    for (const entry of images) if (entry.status === 'fulfilled') URL.revokeObjectURL(entry.value.url);
    throw new Error('Le kit de démonstration est indisponible.');
  }
  const [artwork, logoForLightBg, logoForDarkBg] = images.map(entry => (entry as PromiseFulfilledResult<ImageAsset>).value);
  return { images: { artwork, logoForLightBg, logoForDarkBg }, fonts: {} };
}
