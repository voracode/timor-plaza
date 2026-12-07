import type { EventPromoType, PublishStatus } from "../../src/generated/prisma/client";

export interface EventSeed {
  slug: string;
  type: EventPromoType;
  categorySlug: string;
  status: PublishStatus;
  isFeatured: boolean;
  isRecurring: boolean;
  recurrenceRule?: string;
  /** Weekdays are 0 = Sunday … 6 = Saturday, times are Asia/Dili. */
  recurrenceJson?: { days: number[]; start: string; end?: string };
  locationText: string;
  minSpendUsd?: string;
  titleEn: string;
  titleTet: string;
  titlePt: string;
  titleId: string;
  summaryEn: string;
  summaryTet: string;
  summaryPt: string;
  summaryId: string;
  contentEn: string;
  contentTet: string;
  contentPt: string;
  contentId: string;
}

export const events: EventSeed[] = [
  {
    slug: "saturday-night-market",
    type: "EVENT",
    categorySlug: "markets-festivals",
    status: "PUBLISHED",
    isFeatured: true,
    isRecurring: true,
    recurrenceRule: "Every Saturday 17:00-22:00",
    recurrenceJson: { days: [6], start: "17:00", end: "22:00" },
    locationText: "Timor Plaza Precinct",
    titleEn: "Saturday Night Market — Where Dili Comes Together",
    titleTet: "Merkadu Kalan Sábadu — Fatin ne'ebé Dili Hamutuk",
    titlePt: "Mercado Noturno de Sábado — Onde Dili se Encontra",
    titleId: "Pasar Malam Sabtu — Tempat Dili Berkumpul",
    summaryEn:
      "Culinary Delights · Live Entertainment · Community Connection · Good Times.",
    summaryTet:
      "Han-hemu Gostu · Entretenimentu Ao Vivu · Ligasaun Komunidade · Tempu Diak.",
    summaryPt:
      "Delícias Culinárias · Entretenimento ao Vivo · Ligação à Comunidade · Bons Momentos.",
    summaryId:
      "Kelezatan Kuliner · Hiburan Langsung · Kebersamaan Komunitas · Waktu Menyenangkan.",
    contentEn:
      "Every Saturday from 5:00 PM until 10:00 PM (Dili time) the Timor Plaza precinct comes alive with food, wine, beer, retail stalls and live entertainment. Bring family and friends and enjoy a night out in the heart of Dili.",
    contentTet:
      "Kada Sábadu husi tuku 5:00 lokraik to'o tuku 10:00 kalan (oras Dili) área Timor Plaza moris ho han-hemu, vinu, serveja, loja ki'ik no entretenimentu ao vivu. Lori família no belun sira atu gosta kalan ida iha klaran Dili nian.",
    contentPt:
      "Todos os sábados, das 17:00 às 22:00 (hora de Dili), o espaço do Timor Plaza ganha vida com gastronomia, vinho, cerveja, bancas de comércio e entretenimento ao vivo. Venha com a família e amigos e desfrute de uma noite no coração de Dili.",
    contentId:
      "Setiap Sabtu pukul 17.00 hingga 22.00 (waktu Dili), kawasan Timor Plaza hidup dengan kuliner, anggur, bir, stan ritel, dan hiburan langsung. Ajak keluarga dan teman untuk menikmati malam di jantung kota Dili.",
  },
  {
    slug: "timor-plaza-mall-livestream",
    type: "EVENT",
    categorySlug: "livestreams",
    status: "PUBLISHED",
    isFeatured: false,
    isRecurring: true,
    recurrenceRule: "Every Friday 17:00",
    recurrenceJson: { days: [5], start: "17:00" },
    locationText: "Online — Timor Plaza social channels",
    titleEn: "Timor Plaza Mall Livestream",
    titleTet: "Livestream Mall Timor Plaza",
    titlePt: "Livestream do Mall Timor Plaza",
    titleId: "Livestream Mall Timor Plaza",
    summaryEn: "Weekly promotion highlights and live deals, every Friday at 5:00 PM.",
    summaryTet: "Destake promosaun semana nian no oferta ao vivu, kada Sesta tuku 5:00 lokraik.",
    summaryPt: "Destaques semanais de promoções e ofertas em direto, todas as sextas-feiras às 17:00.",
    summaryId: "Sorotan promosi mingguan dan penawaran langsung, setiap Jumat pukul 17.00.",
    contentEn:
      "Join the Timor Plaza Mall Livestream every Friday at 5:00 PM (Dili time) for this week's promotion highlights and live deals from across the Plaza.",
    contentTet:
      "Tuir Livestream Mall Timor Plaza kada Sesta tuku 5:00 lokraik (oras Dili) atu hatene destake promosaun semana ne'e no oferta ao vivu husi Plaza tomak.",
    contentPt:
      "Acompanhe o Livestream do Mall Timor Plaza todas as sextas-feiras às 17:00 (hora de Dili) para ver os destaques de promoções e as ofertas em direto de todo o Plaza.",
    contentId:
      "Ikuti Livestream Mall Timor Plaza setiap Jumat pukul 17.00 (waktu Dili) untuk sorotan promosi minggu ini dan penawaran langsung dari seluruh Plaza.",
  },
  {
    // A reusable template: duplicate it in Admin → Promos, set dates, then publish.
    // Items past `expiresAt` are archived automatically and never shown publicly.
    slug: "shop-and-spend-10-redeem",
    type: "PROMO",
    categorySlug: "shopping-campaigns",
    status: "DRAFT",
    isFeatured: false,
    isRecurring: false,
    locationText: "Participating stores in CBD 2, CBD 3, CBD 4 and CBD 10",
    minSpendUsd: "10.00",
    titleEn: "Shop & Spend $10 — Redeem Campaign",
    titleTet: "Sosa no Gasta $10 — Kampaña Redime",
    titlePt: "Compre e Gaste $10 — Campanha de Resgate",
    titleId: "Belanja & Habiskan $10 — Kampanye Tukar Hadiah",
    summaryEn: "Spend a minimum of $10.00 at participating stores and redeem your reward.",
    summaryTet: "Gasta minimu $10.00 iha loja partisipante sira no redime ita nia prémiu.",
    summaryPt: "Gaste um mínimo de $10.00 nas lojas participantes e resgate o seu prémio.",
    summaryId: "Belanja minimal $10.00 di toko peserta dan tukarkan hadiah Anda.",
    contentEn:
      "Spend a minimum of $10.00 in a single visit at participating stores across CBD 2, CBD 3, CBD 4 and CBD 10, then redeem your reward at the campaign counter. Campaign dates and terms are set when the campaign is scheduled; once the end date passes the campaign is archived automatically.",
    contentTet:
      "Gasta minimu $10.00 iha vizita ida iha loja partisipante sira iha CBD 2, CBD 3, CBD 4 no CBD 10, depois redime ita nia prémiu iha balkaun kampaña nian. Data no termu kampaña tau bainhira kampaña ne'e agenda; bainhira data remata liu, kampaña ne'e arkiva automátiku.",
    contentPt:
      "Gaste um mínimo de $10.00 numa única visita nas lojas participantes do CBD 2, CBD 3, CBD 4 e CBD 10 e resgate o seu prémio no balcão da campanha. As datas e condições são definidas quando a campanha é agendada; depois da data de fim, a campanha é arquivada automaticamente.",
    contentId:
      "Belanja minimal $10.00 dalam satu kunjungan di toko peserta di CBD 2, CBD 3, CBD 4, dan CBD 10, lalu tukarkan hadiah Anda di konter kampanye. Tanggal dan ketentuan ditetapkan saat kampanye dijadwalkan; setelah tanggal berakhir, kampanye diarsipkan secara otomatis.",
  },
];
