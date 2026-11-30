// Tool texts in Arabic, English and French, in the order the levels are played.
const TOOLS = [
  {
    "id": "spatula",
    "cat": "hand",
    "name": {
      "ar": "الطاسة والملعقة",
      "en": "Mixing bowl & spatula",
      "fr": "Bol et spatule"
    },
    "desc": {
      "ar": "طاسة مطاطية مرنة وملعقة معدنية لخلط الجبس مع الماء يدوياً.",
      "en": "A flexible rubber bowl and a metal spatula for mixing plaster with water by hand.",
      "fr": "Un bol en caoutchouc souple et une spatule métallique pour mélanger le plâtre et l'eau à la main."
    },
    "tip": {
      "ar": "ضع الماء أولاً ثم البودرة، وليس العكس، لتجنّب التكتّلات.",
      "en": "Water first, then powder, never the reverse, to avoid lumps.",
      "fr": "D'abord l'eau, puis la poudre, jamais l'inverse, pour éviter les grumeaux."
    },
    "play": {
      "ar": "دوّر إصبعك داخل الطاسة لتذويب الكتل… لكن لا تسرع كثيراً!",
      "en": "Stir in circles to smooth out the lumps — not too fast!",
      "fr": "Tourne en cercles pour faire disparaître les grumeaux — pas trop vite !"
    }
  },
  {
    "id": "vibrator",
    "cat": "machines",
    "name": {
      "ar": "الهزّاز",
      "en": "Plaster vibrator",
      "fr": "Vibreur"
    },
    "desc": {
      "ar": "يهزّ طبعة الأسنان أثناء صبّ الجبس كي يخرج الهواء ويملأ الجبس كل التفاصيل.",
      "en": "Shakes the impression while plaster is poured so air escapes and plaster fills every detail.",
      "fr": "Fait vibrer l'empreinte pendant la coulée du plâtre pour chasser l'air et remplir chaque détail."
    },
    "tip": {
      "ar": "اهتزاز قوي جداً قد يحرّك الطبعة: ابدأ بسرعة متوسطة.",
      "en": "Too strong a vibration can move the impression: start at medium speed.",
      "fr": "Une vibration trop forte peut déplacer l'empreinte : commencez à vitesse moyenne."
    },
    "play": {
      "ar": "افقع فقاعات الهواء قبل أن يتصلّب الجبس!",
      "en": "Pop the air bubbles before the plaster sets!",
      "fr": "Éclate les bulles d'air avant que le plâtre ne durcisse !"
    }
  },
  {
    "id": "trimmer",
    "cat": "machines",
    "name": {
      "ar": "مشذّب النماذج",
      "en": "Model trimmer",
      "fr": "Taille-plâtre"
    },
    "desc": {
      "ar": "قرص كاشط يدور مع الماء ليقصّ قاعدة النموذج الجبسي ويجعل جوانبه مستوية ومرتبة.",
      "en": "A wet abrasive wheel that trims the base of a plaster model to neat, flat sides.",
      "fr": "Une meule abrasive arrosée d'eau qui taille le socle du modèle en plâtre pour obtenir des côtés plats et nets."
    },
    "tip": {
      "ar": "أبعد أصابعك عن القرص ولا تشغّله أبداً بدون ماء.",
      "en": "Keep fingers away from the wheel and never run it without water.",
      "fr": "Gardez les doigts loin de la meule et ne la faites jamais tourner sans eau."
    },
    "play": {
      "ar": "اضغط مطوّلاً لدفع النموذج، وارفع إصبعك عند الخط الأحمر.",
      "en": "Hold to push the model, let go right at the red line.",
      "fr": "Maintiens pour pousser le modèle, relâche pile sur la ligne rouge."
    }
  },
  {
    "id": "scanner",
    "cat": "machines",
    "name": {
      "ar": "الماسح الضوئي",
      "en": "Lab scanner",
      "fr": "Scanner de laboratoire"
    },
    "desc": {
      "ar": "يصوّر النموذج الجبسي من كل الجهات ويحوّله إلى نموذج رقمي ثلاثي الأبعاد في الحاسوب.",
      "en": "Captures the plaster model from every side and turns it into a 3D digital model.",
      "fr": "Capture le modèle en plâtre sous tous les angles et le transforme en modèle numérique 3D."
    },
    "tip": {
      "ar": "نظّف النموذج من الغبار والفقاعات قبل المسح لنتيجة دقيقة.",
      "en": "Clean dust and bubbles off the model before scanning for an accurate result.",
      "fr": "Enlevez la poussière et les bulles du modèle avant de scanner pour un résultat précis."
    },
    "play": {
      "ar": "اسحب لتدوير النموذج، وتوقّف قليلاً ليصوّر الماسح كل جهة.",
      "en": "Drag to turn the model, pause so the scanner captures each side.",
      "fr": "Glisse pour tourner le modèle, fais une pause pour scanner chaque face."
    }
  },
  {
    "id": "milling",
    "cat": "machines",
    "name": {
      "ar": "آلة التفريز (CAD/CAM)",
      "en": "Milling machine (CAD/CAM)",
      "fr": "Usineuse (CFAO)"
    },
    "desc": {
      "ar": "تنحت التاج من قطعة زركونيا أو شمع أو راتنج حسب التصميم المرسوم في الحاسوب.",
      "en": "Carves the crown out of a zirconia, wax or resin block, following the computer design.",
      "fr": "Taille la couronne dans un bloc de zircone, de cire ou de résine, selon le design réalisé sur ordinateur."
    },
    "tip": {
      "ar": "الزركونيا تنكمش حوالي 20–25% عند التلبيد، لذلك تُنحت أكبر قليلاً.",
      "en": "Zirconia shrinks about 20–25% when sintered, so it is milled slightly larger.",
      "fr": "La zircone se rétracte d'environ 20 à 25 % au frittage, elle est donc usinée un peu plus grande."
    },
    "play": {
      "ar": "اتبع الخط المنقّط بإصبعك لنحت التاج.",
      "en": "Trace the dotted line to carve the crown.",
      "fr": "Suis la ligne pointillée pour usiner la couronne."
    }
  },
  {
    "id": "printer",
    "cat": "machines",
    "name": {
      "ar": "الطابعة ثلاثية الأبعاد",
      "en": "3D printer",
      "fr": "Imprimante 3D"
    },
    "desc": {
      "ar": "تطبع النماذج والجبائر والتيجان المؤقتة من راتنج سائل يتصلّب بالضوء فوق البنفسجي.",
      "en": "Prints models, splints and temporary crowns from liquid resin hardened by UV light.",
      "fr": "Imprime des modèles, des gouttières et des couronnes provisoires en résine liquide durcie par la lumière UV."
    },
    "tip": {
      "ar": "الراتنج السائل يهيّج الجلد: استعمل القفازات دائماً.",
      "en": "Liquid resin irritates skin: always wear gloves.",
      "fr": "La résine liquide irrite la peau : portez toujours des gants."
    },
    "play": {
      "ar": "اضغط عندما تلمس المنصة الراتنج (المؤشر في الأخضر) لتصليب كل طبقة.",
      "en": "Tap when the plate touches the resin (marker in the green) to cure each layer.",
      "fr": "Touche quand le plateau touche la résine (repère dans le vert) pour durcir chaque couche."
    }
  },
  {
    "id": "sandblaster",
    "cat": "machines",
    "name": {
      "ar": "جهاز السفع الرملي",
      "en": "Sandblaster",
      "fr": "Sableuse"
    },
    "desc": {
      "ar": "يرشّ بودرة أكسيد الألومنيوم بضغط الهواء لتنظيف القطعة وجعل سطحها خشناً ليلتصق جيداً.",
      "en": "Blasts aluminium-oxide powder with air pressure to clean the piece and roughen it for better bonding.",
      "fr": "Projette de la poudre d'oxyde d'aluminium sous pression d'air pour nettoyer la pièce et la rendre rugueuse pour une meilleure adhésion."
    },
    "tip": {
      "ar": "لا تُشغّل الجهاز إلا والغطاء مغلق والشفط شغّال: الغبار مضرّ للرئتين.",
      "en": "Only blast with the lid closed and suction on: the dust harms your lungs.",
      "fr": "Sablez uniquement couvercle fermé et aspiration en marche : la poussière est nocive pour les poumons."
    },
    "play": {
      "ar": "رُشّ كل السطح اللامع… وتحرّك، لا تبقَ في مكان واحد!",
      "en": "Blast every shiny spot — keep moving, don't stay in one place!",
      "fr": "Sable toutes les zones brillantes — bouge, ne reste pas au même endroit !"
    }
  },
  {
    "id": "brush",
    "cat": "hand",
    "name": {
      "ar": "فرشاة السيراميك",
      "en": "Ceramic brush",
      "fr": "Pinceau à céramique"
    },
    "desc": {
      "ar": "فرشاة ناعمة لوضع طبقات عجينة السيراميك فوق الهيكل لإعطاء السن لونه الطبيعي.",
      "en": "A fine brush used to layer ceramic paste onto the framework to give the tooth its natural colour.",
      "fr": "Un pinceau fin pour monter les couches de pâte céramique sur l'armature et donner à la dent sa teinte naturelle."
    },
    "tip": {
      "ar": "اسحب الماء الزائد بمنديل ورقي لتصبح الطبقة متماسكة.",
      "en": "Blot excess water with a tissue to condense the layer.",
      "fr": "Absorbez l'excès d'eau avec un papier pour condenser la couche."
    },
    "play": {
      "ar": "اختر اللون ولوّن الطبقات بالترتيب: 1 معتم، 2 عاج، 3 مينا.",
      "en": "Pick the colour and paint the layers in order: 1 opaque, 2 dentine, 3 enamel.",
      "fr": "Choisis la couleur et peins les couches dans l'ordre : 1 opaque, 2 dentine, 3 émail."
    }
  },
  {
    "id": "furnace",
    "cat": "machines",
    "name": {
      "ar": "فرن السيراميك",
      "en": "Ceramic furnace",
      "fr": "Four à céramique"
    },
    "desc": {
      "ar": "فرن يُذيب طبقات بودرة السيراميك ويحوّلها إلى طبقة صلبة ولامعة فوق التاج.",
      "en": "Fuses layers of ceramic powder into a hard, glossy surface on the crown.",
      "fr": "Fait fondre les couches de poudre céramique pour obtenir une surface dure et brillante sur la couronne."
    },
    "tip": {
      "ar": "لا تفتح الفرن وهو ساخن جداً: التبريد المفاجئ قد يشقّق السيراميك.",
      "en": "Never open it while very hot: sudden cooling can crack the ceramic.",
      "fr": "Ne jamais ouvrir le four trop chaud : un refroidissement brutal peut fissurer la céramique."
    },
    "play": {
      "ar": "اضغط مطوّلاً للتسخين، وأبقِ الحرارة في المنطقة الخضراء.",
      "en": "Hold to heat — keep the temperature in the green zone.",
      "fr": "Maintiens pour chauffer — garde la température dans la zone verte."
    }
  },
  {
    "id": "micromotor",
    "cat": "hand",
    "name": {
      "ar": "المحرّك الدقيق (ميكروموتور)",
      "en": "Micromotor",
      "fr": "Micromoteur"
    },
    "desc": {
      "ar": "قبضة يدوية تدير سنابل (فريزات) بسرعة عالية لقصّ وتعديل وتشطيب القطع.",
      "en": "A handpiece that spins burs at high speed to cut, adjust and finish pieces.",
      "fr": "Une pièce à main qui fait tourner des fraises à grande vitesse pour couper, ajuster et finir les pièces."
    },
    "tip": {
      "ar": "السرعة العالية ليست دائماً أفضل: الزركونيا والسيراميك يحتاجان سرعة وسنبلة مناسبتين.",
      "en": "Faster is not always better: zirconia and ceramic need the right speed and bur.",
      "fr": "Plus vite n'est pas toujours mieux : la zircone et la céramique demandent la bonne vitesse et la bonne fraise."
    },
    "play": {
      "ar": "أزِل الزوائد الحمراء بالسنبلة دون أن تحفر في التاج.",
      "en": "Grind off the red excess without digging into the crown.",
      "fr": "Meule les excès rouges sans creuser la couronne."
    }
  },
  {
    "id": "articulator",
    "cat": "hand",
    "name": {
      "ar": "المِفصل (أرتيكولاتور)",
      "en": "Articulator",
      "fr": "Articulateur"
    },
    "desc": {
      "ar": "جهاز يحاكي حركة الفك ليتأكد صانع الأسنان من أن الأسنان تُطبِق على بعضها بشكل صحيح.",
      "en": "Simulates jaw movement so the technician can check that the teeth bite together correctly.",
      "fr": "Simule les mouvements de la mâchoire pour vérifier que les dents s'engrènent correctement."
    },
    "tip": {
      "ar": "تأكد أن الدبوس الأمامي مضبوط على الصفر قبل التركيب.",
      "en": "Make sure the incisal pin is set to zero before mounting.",
      "fr": "Vérifiez que la tige incisive est réglée sur zéro avant le montage."
    },
    "play": {
      "ar": "اضغط على النقاط الحمراء (مرتين) قبل أن ينغلق الفك!",
      "en": "Tap the red high spots (twice) before the jaw closes!",
      "fr": "Touche les points rouges (deux fois) avant que la mâchoire se ferme !"
    }
  },
  {
    "id": "polisher",
    "cat": "machines",
    "name": {
      "ar": "آلة التلميع",
      "en": "Polishing lathe",
      "fr": "Tour à polir"
    },
    "desc": {
      "ar": "محرّك بفرشاة أو قرص قماش يدور بسرعة لتلميع الأجهزة والتيجان حتى تلمع.",
      "en": "A motor with spinning brushes or cloth wheels that polishes dentures and crowns to a shine.",
      "fr": "Un moteur avec des brosses ou des disques en tissu qui tournent pour polir les prothèses et les couronnes jusqu'à ce qu'elles brillent."
    },
    "tip": {
      "ar": "أمسك القطعة بقوة تحت مستوى المحور حتى لا يقذفها القرص.",
      "en": "Hold the piece firmly below the spindle so the wheel cannot throw it.",
      "fr": "Tenez la pièce fermement sous l'axe pour que le disque ne puisse pas la projeter."
    },
    "play": {
      "ar": "اسحب التاج إلى القرص وحرّكه باستمرار ليلمع… إن توقفت يسخن!",
      "en": "Drag the crown onto the wheel and keep it moving — stop and it overheats!",
      "fr": "Amène la couronne sur le disque et bouge sans arrêt — si tu t'arrêtes, elle chauffe !"
    }
  },
  {
    "id": "steam",
    "cat": "machines",
    "name": {
      "ar": "منظّف البخار",
      "en": "Steam cleaner",
      "fr": "Nettoyeur vapeur"
    },
    "desc": {
      "ar": "يُطلق بخاراً ساخناً بضغط عالٍ لإزالة بقايا الشمع والجبس والبودرة عن القطع.",
      "en": "Shoots hot, high-pressure steam to remove wax, plaster and powder residue from pieces.",
      "fr": "Projette de la vapeur chaude sous haute pression pour enlever les restes de cire, de plâtre et de poudre."
    },
    "tip": {
      "ar": "البخار ساخن جداً: أمسك القطعة بملقط لا بيدك.",
      "en": "Steam is very hot: hold the piece with tweezers, not your fingers.",
      "fr": "La vapeur est très chaude : tenez la pièce avec une pince, pas avec les doigts."
    },
    "play": {
      "ar": "نظّف الشمع الأخضر بالبخار… واحذر أن تصيب اليد!",
      "en": "Steam off the green wax — and don't hit the hand!",
      "fr": "Nettoie la cire verte à la vapeur — et évite la main !"
    }
  },
  {
    "id": "waxknife",
    "cat": "hand",
    "name": {
      "ar": "سكين الشمع",
      "en": "Wax knife",
      "fr": "Couteau à cire"
    },
    "desc": {
      "ar": "أداة معدنية تُسخَّن لتذويب الشمع وبناء شكل السن عليه قطرة بقطرة ثم نحت تفاصيله.",
      "en": "A metal tool heated to melt wax, build up the tooth shape drop by drop, then carve the details.",
      "fr": "Un instrument métallique que l'on chauffe pour faire fondre la cire, monter la forme de la dent goutte à goutte, puis sculpter les détails."
    },
    "tip": {
      "ar": "شمع ساخن جداً ينكمش أكثر عند التبريد: سخّن بما يكفي فقط.",
      "en": "Overheated wax shrinks more as it cools: heat only as much as needed.",
      "fr": "Une cire trop chauffée se rétracte davantage en refroidissant : chauffez juste ce qu'il faut."
    },
    "play": {
      "ar": "سخّن السكين في اللهب (1)، ثم مرّره فوق الشكل (2) لوضع الشمع.",
      "en": "Heat the knife in the flame (1), then drag over the shape (2) to add wax.",
      "fr": "Chauffe le couteau dans la flamme (1), puis glisse sur la forme (2) pour déposer la cire."
    }
  },
  {
    "id": "vacuum",
    "cat": "machines",
    "name": {
      "ar": "خلّاط الفراغ",
      "en": "Vacuum mixer",
      "fr": "Malaxeur sous vide"
    },
    "desc": {
      "ar": "يخلط الجبس أو مادة الكسوة مع الماء ويسحب الهواء لتحصل على خليط ناعم بلا فقاعات.",
      "en": "Mixes plaster or investment with water while removing air for a smooth, bubble-free mix.",
      "fr": "Mélange le plâtre ou le revêtement avec l'eau en retirant l'air, pour un mélange lisse et sans bulles."
    },
    "tip": {
      "ar": "احترم نسبة الماء/البودرة التي يحددها المصنّع لضمان صلابة الجبس.",
      "en": "Follow the maker's water/powder ratio so the plaster sets hard.",
      "fr": "Respectez le rapport eau/poudre du fabricant pour que le plâtre durcisse bien."
    },
    "play": {
      "ar": "اضغط مطوّلاً لصبّ الماء ثم البودرة حتى الخط الأخضر، ثم حافظ على الفراغ في الأخضر.",
      "en": "Hold to pour water, then powder, up to the green mark — then keep the vacuum in the green.",
      "fr": "Maintiens pour verser l'eau puis la poudre jusqu'au repère vert — puis garde le vide dans le vert."
    }
  }
];
