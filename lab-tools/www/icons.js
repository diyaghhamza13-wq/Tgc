// 24 × 24 pixel icons, one per tool.
const ICONS = {
  spatula(P) { P.ellipse(12, 15, 10, 6, 'k'); P.ellipse(12, 15, 9, 5, 's'); P.ellipse(12, 13, 8, 2, 'w'); P.line(14, 13, 21, 2, 'k', 3); P.line(14, 13, 21, 2, 'g'); P.rect(11, 12, 5, 3, 'g'); },
  vibrator(P) { P.box(3, 17, 18, 6, 'T', 'k', 't'); P.box(2, 14, 20, 4, 'd', 'k'); P.box(4, 8, 16, 7, 'g', 'k'); P.rect(5, 9, 14, 5, 'w'); P.ring(9, 11, 1, 'G'); P.px(14, 12, 'G'); P.px(0, 15, 'l'); P.px(23, 15, 'l'); P.px(0, 18, 'l'); P.px(23, 18, 'l'); },
  trimmer(P) { P.circle(7, 11, 8, 'k'); P.circle(7, 11, 7, 'G'); P.circle(7, 11, 2, 'd'); P.px(4, 7, 'g'); P.px(10, 13, 'g'); P.box(13, 12, 10, 6, 'w', 'k'); P.rect(14, 9, 3, 3, 'i'); P.rect(18, 9, 3, 3, 'i'); P.rect(0, 19, 24, 2, 'd'); },
  scanner(P) { P.box(1, 2, 22, 20, 'g', 'k', 'w'); P.rect(3, 6, 18, 14, 'k'); P.rect(10, 4, 4, 2, 'c'); P.ellipse(12, 17, 7, 2, 'G'); P.box(7, 12, 10, 5, 'w', 'G'); for (let y = 8; y < 16; y += 3) P.rect(5, y, 14, 1, 'n'); },
  milling(P) { P.box(1, 1, 22, 22, 'g', 'k', 'w'); P.rect(3, 3, 18, 16, 'd'); P.box(6, 11, 12, 7, 'w', 'k'); P.box(9, 3, 6, 5, 'g', 'k'); P.rect(11, 8, 2, 4, 'y'); P.rect(16, 20, 5, 2, 't'); },
  printer(P) { P.box(16, 1, 3, 20, 'G', 'k'); P.box(3, 17, 18, 6, 'd', 'k'); P.box(4, 13, 13, 5, 'g', 'k'); P.rect(5, 14, 11, 3, 'o'); P.box(4, 4, 14, 3, 'g', 'k'); P.rect(7, 7, 8, 5, 'I'); },
  sandblaster(P) { P.box(1, 2, 22, 20, 'g', 'k', 'w'); P.rect(3, 4, 18, 9, 'd'); P.circle(7, 17, 3, 'k'); P.circle(17, 17, 3, 'k'); P.rect(13, 7, 5, 5, 'G'); for (let k = 0; k < 5; k++) P.px(6 + k * 1.5, 6 + k, 'w'); },
  brush(P) { crownSprite(P, 1, 10, 'y', 1, 'k', 'w'); P.line(13, 10, 22, 1, 'k', 3); P.line(13, 10, 22, 1, 'n'); P.rect(11, 10, 3, 3, 'm'); P.rect(10, 12, 2, 2, 'c'); },
  furnace(P) { P.box(2, 13, 20, 10, 'g', 'k', 'w'); P.rect(11, 15, 9, 4, 'k'); P.rect(12, 16, 7, 2, 'o'); P.rect(4, 16, 2, 2, 't'); P.box(4, 1, 16, 12, 'g', 'k', 'w'); P.rect(6, 3, 12, 2, 'd'); P.rect(5, 11, 14, 1, 'o'); },
  micromotor(P) { P.box(1, 15, 9, 8, 'd', 'k'); P.rect(2, 17, 7, 3, 'c'); P.line(9, 16, 12, 12, 'd', 2); P.line(12, 12, 20, 4, 'k', 4); P.line(12, 12, 20, 4, 'g', 2); P.line(20, 4, 23, 1, 'y'); },
  articulator(P) { P.box(1, 20, 22, 3, 'g', 'k'); P.box(19, 3, 3, 18, 'g', 'k'); P.box(1, 3, 21, 3, 'g', 'k'); P.box(3, 6, 14, 4, 'w', 'G'); P.rect(4, 10, 12, 2, 'i'); P.box(3, 15, 14, 5, 'w', 'G'); P.rect(4, 13, 12, 2, 'i'); P.rect(7, 13, 2, 1, 'r'); },
  polisher(P) { P.box(8, 9, 8, 10, 'd', 'k'); P.rect(9, 17, 6, 1, 'l'); P.rect(0, 11, 24, 2, 'g'); P.circle(4, 12, 4, 'm'); P.circle(20, 12, 4, 'k'); P.circle(20, 12, 3, 'w'); P.box(6, 19, 12, 4, 'G', 'k'); },
  steam(P) { P.box(1, 12, 10, 11, 'g', 'k', 'w'); P.rect(3, 14, 4, 3, 'k'); P.line(10, 15, 14, 9, 'd', 2); P.box(12, 6, 7, 4, 'g', 'k'); P.circle(21, 6, 2, 'w'); P.circle(22, 2, 1, 'w'); P.circle(19, 3, 1, 'g'); },
  waxknife(P) { P.box(2, 16, 8, 7, 'B', 'k', 'c'); P.rect(4, 9, 4, 7, 'o'); P.rect(5, 6, 2, 4, 'y'); P.rect(5, 12, 2, 3, 'Y'); P.line(11, 14, 22, 3, 'k', 3); P.line(11, 14, 22, 3, 'G'); P.rect(13, 16, 8, 6, 't'); P.rect(13, 16, 8, 1, 'l'); },
  vacuum(P) { P.box(14, 1, 9, 22, 'g', 'k', 'w'); P.circle(18, 6, 3, 'w'); P.px(18, 5, 'r'); P.px(19, 4, 'r'); P.box(1, 5, 12, 3, 'G', 'k'); P.rect(6, 8, 2, 6, 'G'); P.rect(1, 9, 12, 13, 'k'); P.rect(2, 9, 10, 12, 'n'); P.rect(2, 14, 10, 7, 'i'); P.rect(3, 13, 8, 2, 'G'); }
};
