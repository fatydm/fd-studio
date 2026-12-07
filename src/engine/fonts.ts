import type { FontAsset, FontRole } from '../types/assets';

let fontSequence = 0;

export async function loadFontFromFile(file: File, role: FontRole): Promise<FontAsset> {
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) throw new Error('Choisissez une police TTF, OTF, WOFF ou WOFF2.');
  const face = new FontFace(`Faty_${role}_${++fontSequence}`, await file.arrayBuffer());
  await face.load();
  document.fonts.add(face);
  await document.fonts.ready;
  return { face, name: file.name };
}
