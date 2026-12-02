/* Swatches and positions match the nine rows of images/calculator-colour-previews.webp. */
const CALCULATOR_PAINTS = (() => {
  const marineBlue = ['Marine Blue', '#1b3f78'];
  const spaceGrey = ['Space Grey', '#505e71'];
  const rubyRed = ['Ruby Red', '#aa2937'];
  const armourSilver = ['Armour Silver', '#aaaeb3'];
  const snowWhite = ['Snow White', '#f0f2f5'];
  const quartzBlack = ['Quartz Black', '#21232a'];
  const jetGrey = ['Jet Grey', '#515257'];
  const lithiumWhite = ['Lithium White', '#edeef0'];
  const obsidianBlack = ['Obsidian Black', '#22252a'];
  const quartzRose = ['Quartz Rose', '#d7a8ac'];
  const slateGrey = ['Slate Grey', '#555967'];
  const s70 = [quartzBlack, spaceGrey, snowWhite, marineBlue, armourSilver];
  const palettes = [
    ['saga', [marineBlue, spaceGrey, rubyRed, armourSilver, snowWhite]],
    ['s70', s70],
    ['s70rs', s70],
    ['x50', [armourSilver, snowWhite, jetGrey, quartzBlack, ['Teal Bayou Green', '#176272']]],
    ['x70', [snowWhite, armourSilver, jetGrey, marineBlue]],
    ['x90', [quartzBlack, marineBlue, armourSilver, snowWhite, jetGrey]],
    ['emas5', [['Graphite Silver', '#a3a7a9'], slateGrey, ['Jade Green', '#b3c9a6'], ['Marble Cream', '#e2cfa6'], quartzRose]],
    ['emas7ev', [lithiumWhite, ['Turquoise Green', '#80b7b8'], slateGrey, ['Platinum Silver', '#b0b9c7'], quartzRose, obsidianBlack]],
    ['emas7phev', [['Aquamarine Blue', '#6089b6'], obsidianBlack, ['Galena Grey', '#747b80'], lithiumWhite, ['Mercury Silver', '#b8babd'], ['Emerald Green', '#264b3c']]],
  ];
  return Object.fromEntries(palettes.map(([family, colours], row) => [
    family, colours.map(([name, swatch], column) => ({name, swatch, row, column})),
  ]));
})();
