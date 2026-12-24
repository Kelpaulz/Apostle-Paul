import type { Song } from "@/types/presenter";

export const INITIAL_SONGS: Song[] = [
  {
    id: "song-amazing-grace",
    title: "Amazing Grace",
    author: "John Newton",
    ccli: "22025",
    key: "G",
    tempo: 72,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    notes: "Acoustic intro on G; build gently into Verse 3.",
    sections: [
      {
        id: "ag-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "[G]Amazing grace, how [C]sweet the [G]sound\nThat saved a [Em]wretch like [D]me\nI [G]once was lost, but [C]now am [G]found\nWas blind, but [D]now I [G]see",
      },
      {
        id: "ag-v2",
        type: "verse",
        label: "Verse 2",
        shortLabel: "V2",
        lyrics:
          "[G]'Twas grace that taught my [C]heart to [G]fear\nAnd grace my [Em]fears re[D]lieved\nHow [G]precious did that [C]grace ap[G]pear\nThe hour I [D]first be[G]lieved",
      },
      {
        id: "ag-v3",
        type: "verse",
        label: "Verse 3",
        shortLabel: "V3",
        lyrics:
          "[G]Through many dangers, [C]toils and [G]snares\nI have al[Em]ready [D]come\n'Tis [G]grace hath brought me [C]safe thus [G]far\nAnd grace will [D]lead me [G]home",
      },
      {
        id: "ag-v4",
        type: "verse",
        label: "Verse 4",
        shortLabel: "V4",
        lyrics:
          "[G]When we've been there ten [C]thousand [G]years\nBright shining [Em]as the [D]sun\nWe've [G]no less days to [C]sing God's [G]praise\nThan when we'd [D]first be[G]gun",
      },
    ],
    arrangement: ["ag-v1", "ag-v2", "ag-v3", "ag-v4"],
  },
  {
    id: "song-holy-holy-holy",
    title: "Holy, Holy, Holy! Lord God Almighty",
    author: "Reginald Heber · John B. Dykes",
    ccli: "1156",
    key: "D",
    tempo: 88,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    notes: "Full congregation opener. Hold final chord on Verse 4.",
    sections: [
      {
        id: "hhh-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "[D]Holy, holy, [Bm]holy! [A]Lord God Al[D]mighty!\nEarly in the [G]morning our [D]song shall rise to [A]Thee;\n[D]Holy, holy, [Bm]holy, [A]merciful and [D]mighty!\nGod in three [Bm]Persons, [G]blessed [A]Trini[D]ty!",
      },
      {
        id: "hhh-v2",
        type: "verse",
        label: "Verse 2",
        shortLabel: "V2",
        lyrics:
          "[D]Holy, holy, [Bm]holy! All the [A]saints a[D]dore Thee,\nCasting down their [G]golden crowns a[D]round the glassy [A]sea;\n[D]Cherubim and [Bm]seraphim [A]falling down be[D]fore Thee,\nWho wast, and [Bm]art, and [G]ever[A]more shalt [D]be.",
      },
      {
        id: "hhh-v3",
        type: "verse",
        label: "Verse 3",
        shortLabel: "V3",
        lyrics:
          "[D]Holy, holy, [Bm]holy! Though the [A]darkness [D]hide Thee,\nThough the eye of [G]sinful man Thy [D]glory may not [A]see;\n[D]Only Thou art [Bm]holy; [A]there is none be[D]side Thee,\nPerfect in [Bm]power, in [G]love, and [A]puri[D]ty.",
      },
      {
        id: "hhh-v4",
        type: "verse",
        label: "Verse 4",
        shortLabel: "V4",
        lyrics:
          "[D]Holy, holy, [Bm]holy! [A]Lord God Al[D]mighty!\nAll Thy works shall [G]praise Thy name, in [D]earth, and sky, and [A]sea;\n[D]Holy, holy, [Bm]holy; [A]merciful and [D]mighty!\nGod in three [Bm]Persons, [G]blessed [A]Trini[D]ty!",
      },
    ],
    arrangement: ["hhh-v1", "hhh-v2", "hhh-v3", "hhh-v4"],
  },
  {
    id: "song-it-is-well",
    title: "It Is Well with My Soul",
    author: "Horatio G. Spafford · Philip P. Bliss",
    ccli: "25376",
    key: "C",
    tempo: 76,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    notes: "Chorus repeats after Verse 3 if congregation stays singing.",
    sections: [
      {
        id: "iiw-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "[C]When peace like a river at[F]tendeth my [C]way,\nWhen [Am]sorrows like [D7]sea billows [G]roll;\nWhat[C]ever my [F]lot, Thou hast [D7]taught me to [G]say,\nIt is [C]well, it is [G]well with my [C]soul.",
      },
      {
        id: "iiw-c",
        type: "chorus",
        label: "Chorus",
        shortLabel: "C",
        lyrics:
          "It is [C]well (it is [G]well) with my [C]soul (with my soul),\nIt is [F]well, it is [G]well with my [C]soul.",
      },
      {
        id: "iiw-v2",
        type: "verse",
        label: "Verse 2",
        shortLabel: "V2",
        lyrics:
          "[C]My sin—oh, the bliss of this [F]glorious [C]thought!—\nMy [Am]sin, not in [D7]part but the [G]whole,\nIs [C]nailed to the [F]cross, and I [D7]bear it no [G]more,\nPraise the [C]Lord, praise the [G]Lord, O my [C]soul!",
      },
      {
        id: "iiw-v3",
        type: "verse",
        label: "Verse 3",
        shortLabel: "V3",
        lyrics:
          "[C]And Lord, haste the day when the [F]faith shall be [C]sight,\nThe [Am]clouds be rolled [D7]back as a [G]scroll;\nThe [C]trump shall re[F]sound, and the [D7]Lord shall de[G]scend,\nEven [C]so, it is [G]well with my [C]soul.",
      },
    ],
    arrangement: ["iiw-v1", "iiw-c", "iiw-v2", "iiw-c", "iiw-v3", "iiw-c"],
  },
  {
    id: "song-come-thou-fount",
    title: "Come, Thou Fount of Every Blessing",
    author: "Robert Robinson · John Wyeth",
    ccli: "108389",
    key: "D",
    tempo: 94,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    notes: "Use '---' slide break inside verses for generous font size.",
    sections: [
      {
        id: "ctf-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "[D]Come, Thou Fount of [A]every blessing,\n[G]Tune my heart to [A]sing Thy [D]grace;\nStreams of mercy, [A]never ceasing,\n[G]Call for songs of [A]loudest [D]praise.\n---\nTeach me some mel[A]odious sonnet,\n[Bm]Sung by flaming [G]tongues a[D]bove.\nPraise the mount! I'm [A]fixed upon it,\n[G]Mount of Thy re[A]deeming [D]love.",
      },
      {
        id: "ctf-v2",
        type: "verse",
        label: "Verse 2",
        shortLabel: "V2",
        lyrics:
          "[D]Here I raise my [A]Ebenezer;\n[G]Hither by Thy [A]help I'm [D]come;\nAnd I hope, by [A]Thy good pleasure,\n[G]Safely to ar[A]rive at [D]home.\n---\nJesus sought me [A]when a stranger,\n[Bm]Wandering from the [G]fold of [D]God;\nHe, to rescue [A]me from danger,\n[G]Interposed His [A]precious [D]blood.",
      },
      {
        id: "ctf-v3",
        type: "verse",
        label: "Verse 3",
        shortLabel: "V3",
        lyrics:
          "[D]O to grace how [A]great a debtor\n[G]Daily I'm con[A]strained to [D]be!\nLet Thy goodness, [A]like a fetter,\n[G]Bind my wandering [A]heart to [D]Thee.\n---\nProne to wander, [A]Lord, I feel it,\n[Bm]Prone to leave the [G]God I [D]love;\nHere's my heart, O [A]take and seal it,\n[G]Seal it for Thy [A]courts a[D]bove.",
      },
    ],
    arrangement: ["ctf-v1", "ctf-v2", "ctf-v3"],
  },
  {
    id: "song-be-thou-my-vision",
    title: "Be Thou My Vision",
    author: "Ancient Irish · Eleanor Hull",
    ccli: "30639",
    key: "Eb",
    tempo: 82,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    sections: [
      {
        id: "btmv-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "Be Thou my Vision, O Lord of my heart;\nNaught be all else to me, save that Thou art—\nThou my best thought, by day or by night,\nWaking or sleeping, Thy presence my light.",
      },
      {
        id: "btmv-v2",
        type: "verse",
        label: "Verse 2",
        shortLabel: "V2",
        lyrics:
          "Be Thou my Wisdom, and Thou my true Word;\nI ever with Thee and Thou with me, Lord;\nThou my great Father, I Thy true son;\nThou in me dwelling, and I with Thee one.",
      },
      {
        id: "btmv-v3",
        type: "verse",
        label: "Verse 3",
        shortLabel: "V3",
        lyrics:
          "Riches I heed not, nor man's empty praise,\nThou mine inheritance, now and always:\nThou and Thou only, first in my heart,\nHigh King of Heaven, my Treasure Thou art.",
      },
      {
        id: "btmv-v4",
        type: "verse",
        label: "Verse 4",
        shortLabel: "V4",
        lyrics:
          "High King of Heaven, my victory won,\nMay I reach Heaven's joys, O bright Heaven's Sun!\nHeart of my own heart, whatever befall,\nStill be my Vision, O Ruler of all.",
      },
    ],
    arrangement: ["btmv-v1", "btmv-v2", "btmv-v3", "btmv-v4"],
  },
  {
    id: "song-blessed-assurance",
    title: "Blessed Assurance",
    author: "Fanny J. Crosby · Phoebe P. Knapp",
    ccli: "22329",
    key: "D",
    tempo: 96,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    sections: [
      {
        id: "ba-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "Blessed assurance, Jesus is mine!\nO what a foretaste of glory divine!\nHeir of salvation, purchase of God,\nBorn of His Spirit, washed in His blood.",
      },
      {
        id: "ba-c",
        type: "chorus",
        label: "Chorus",
        shortLabel: "C",
        lyrics:
          "This is my story, this is my song,\nPraising my Savior all the day long;\nThis is my story, this is my song,\nPraising my Savior all the day long.",
      },
      {
        id: "ba-v2",
        type: "verse",
        label: "Verse 2",
        shortLabel: "V2",
        lyrics:
          "Perfect submission, perfect delight,\nVisions of rapture now burst on my sight;\nAngels descending bring from above\nEchoes of mercy, whispers of love.",
      },
      {
        id: "ba-v3",
        type: "verse",
        label: "Verse 3",
        shortLabel: "V3",
        lyrics:
          "Perfect submission, all is at rest,\nI in my Savior am happy and blest,\nWatching and waiting, looking above,\nFilled with His goodness, lost in His love.",
      },
    ],
    arrangement: ["ba-v1", "ba-c", "ba-v2", "ba-c", "ba-v3", "ba-c"],
  },
  {
    id: "song-doxology",
    title: "Doxology (Praise God, from Whom All Blessings Flow)",
    author: "Thomas Ken · Louis Bourgeois",
    ccli: "56204",
    key: "G",
    tempo: 78,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    sections: [
      {
        id: "dox-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "Praise God, from whom all blessings flow;\nPraise Him, all creatures here below;\nPraise Him above, ye heavenly host;\nPraise Father, Son, and Holy Ghost.",
      },
      {
        id: "dox-tag",
        type: "tag",
        label: "Amen",
        shortLabel: "Tag",
        lyrics: "Amen.",
      },
    ],
    arrangement: ["dox-v1", "dox-tag"],
  },
  {
    id: "song-joyful-joyful",
    title: "Joyful, Joyful, We Adore Thee",
    author: "Henry van Dyke · Ludwig van Beethoven",
    ccli: "25321",
    key: "G",
    tempo: 112,
    copyright: "Public Domain",
    updatedAt: "2026-11-30T10:00:00Z",
    sections: [
      {
        id: "jj-v1",
        type: "verse",
        label: "Verse 1",
        shortLabel: "V1",
        lyrics:
          "Joyful, joyful, we adore Thee,\nGod of glory, Lord of love;\nHearts unfold like flowers before Thee,\nOpening to the sun above.",
      },
      {
        id: "jj-v2",
        type: "verse",
        label: "Verse 2",
        shortLabel: "V2",
        lyrics:
          "All Thy works with joy surround Thee,\nEarth and heaven reflect Thy rays,\nStars and angels sing around Thee,\nCenter of unbroken praise.",
      },
      {
        id: "jj-v3",
        type: "verse",
        label: "Verse 3",
        shortLabel: "V3",
        lyrics:
          "Mortals, join the happy chorus,\nWhich the morning stars began;\nFather love is reigning o'er us,\nBrother love binds man to man.",
      },
    ],
    arrangement: ["jj-v1", "jj-v2", "jj-v3"],
  },
];
