import { addDays } from "@/lib/metrics";
import type { CampaignInput, ContactInput, MetricInput, ProductInput } from "@/lib/schemas";

/**
 * DADOS SIMULADOS para conhecer o sistema. Todos ficam marcados como "simulado"
 * e podem ser apagados de uma vez em Configurações. Nunca são mostrados como reais.
 */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function demoData(today: string) {
  const r = rng(20261130);
  const products: ProductInput[] = [
    ["Brinco Argola Dourada Média", "Brincos", 59.9, 18, 24, 41, -70],
    ["Colar Ponto de Luz Cristal", "Colares", 49.9, 14, 30, 52, -40],
    ["Pulseira Riviera Prata", "Pulseiras", 89.9, 31, 12, 9, -95],
    ["Anel Solitário Delicado", "Anéis", 39.9, 11, 18, 27, -15],
    ["Bolsa Mini Matelassê Nude", "Bolsas", 149.9, 68, 6, 4, -120],
    ["Kit Presilhas Pérola (3 un.)", "Cabelo", 29.9, 7, 40, 33, -10],
    ["Choker Corrente Elos", "Colares", 69.9, 22, 3, 21, -60],
    ["Óculos de Sol Gatinho", "Óculos", 99.9, 35, 15, 6, -80],
    ["Brinco Ear Cuff Zircônia", "Brincos", 44.9, 12, 22, 5, -6],
    ["Relógio Feminino Rosé", "Relógios", 179.9, 82, 5, 2, -150],
  ].map(([name, category, price, cost, stock, unitsSold, ago]) => ({
    name: name as string,
    category: category as string,
    price: price as number,
    cost: cost as number,
    stock: stock as number,
    unitsSold: unitsSold as number,
    entryDate: addDays(today, ago as number),
    status: "ativo",
    description: "",
    photoUrl: "",
    source: "simulado",
  }));

  const metrics: MetricInput[] = [];
  let followers = 3150;
  for (let i = 59; i >= 0; i--) {
    const date = addDays(today, -i);
    const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
    const weekend = wd === 5 || wd === 6 ? 1.5 : 1;
    const orders = Math.round((2 + r() * 5) * weekend);
    const ticket = 70 + r() * 60;
    const spend = i < 20 ? Math.round(15 + r() * 10) : 0;
    followers += Math.round(r() * 14 - 2);
    const views = Math.round((900 + r() * 1800) * weekend);
    const o = orders;
    const ig = Math.round(o * 0.4), wa = Math.round(o * 0.3), loja = Math.round(o * 0.15), ind = Math.max(0, o - ig - wa - loja - (spend ? 1 : 0));
    metrics.push({
      date,
      source: "simulado",
      revenue: Math.round(orders * ticket),
      orders,
      newCustomers: Math.max(0, Math.round(orders * (0.3 + r() * 0.3))),
      reach: Math.round(views * 0.7),
      igViews: views,
      igFollowers: followers,
      engagement: Math.round(views * (0.03 + r() * 0.04)),
      whatsappClicks: Math.round(8 + r() * 18),
      leads: Math.round(5 + r() * 10),
      adSpend: spend,
      originInstagram: ig,
      originWhatsapp: wa,
      originLoja: loja,
      originIndicacao: ind,
      originAnuncio: spend ? 1 : 0,
      notes: "",
    });
  }

  const contacts: ContactInput[] = [
    ["Cliente Exemplo Ana", "vip", true, -8, 1240, 14],
    ["Cliente Exemplo Bia", "frequente", true, -15, 560, 7],
    ["Cliente Exemplo Carla", "recente", true, -3, 89.9, 1],
    ["Cliente Exemplo Duda", "inativo", true, -110, 320, 4],
    ["Cliente Exemplo Elisa", "inativo", false, -95, 150, 2],
    ["Cliente Exemplo Fernanda", "novo", true, 0, 0, 0],
    ["Cliente Exemplo Gabi", "vip", true, -20, 980, 11],
    ["Cliente Exemplo Helena", "recente", true, -6, 129.8, 2],
  ].map(([name, segment, optIn, ago, totalSpent, purchases], i) => ({
    name: name as string,
    phone: `5500000000${String(i).padStart(3, "0")}`, // DDD 00 inexistente: números fictícios, nunca recebem mensagem
    segment: segment as ContactInput["segment"],
    optIn: optIn as boolean,
    optInDate: optIn ? addDays(today, -200) : "",
    optOut: false,
    lastPurchase: (purchases as number) > 0 ? addDays(today, ago as number) : "",
    totalSpent: totalSpent as number,
    purchases: purchases as number,
    productsBought: [],
    stage: (segment === "vip" || segment === "frequente" ? "vip" : segment === "inativo" ? "inativo" : segment === "novo" ? "interessado" : "cliente") as ContactInput["stage"],
    interest: ["Brincos dourados", "Colares delicados", "Presentes até R$ 100", "Bolsas", "Óculos", "Brincos", "Relógios", "Anéis"][i],
    productsViewed: [],
    purchaseLog: [],
    origin: i % 2 ? "Instagram" : "Loja física",
    notes: "",
    source: "simulado",
  }));

  const campaigns: CampaignInput[] = [
    {
      name: "Black Friday Day Store (exemplo)", type: "black-friday", status: "encerrada",
      startDate: addDays(today, -10), endDate: addDays(today, -3), productIds: [], budget: 210,
      resultsSource: "simulado", revenue: 2380, spend: 205, leads: 64, sales: 27, reach: 9800,
      plan: null, planEngine: "manual", notes: "",
    },
    {
      name: "Esquenta de Natal (exemplo)", type: "natal", status: "ativa",
      startDate: addDays(today, -4), endDate: addDays(today, 20), productIds: [], budget: 300,
      resultsSource: "simulado", revenue: 180, spend: 96, leads: 11, sales: 2, reach: 3100,
      plan: null, planEngine: "manual", notes: "",
    },
  ];

  return { products, metrics, contacts, campaigns };
}
