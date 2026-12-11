// Formatação de valores para exibição (pt-BR).

export const formatPrice = (value: number): string =>
    value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Tamanho de "99.999,99", o maior preço mascarado. */
export const PRICE_MASK_MAX_LENGTH = 9;

/**
 * Máscara do preço enquanto a pessoa digita, entrando pelos centavos: "8" → "0,08",
 * "8000" → "80,00", "123450" → "1.234,50". Fica só com dígitos e corta em 7 (até 99.999,99).
 * Um valor salvo ("80,00") volta igual.
 */
export const maskPrice = (value: string): string => {
    const d = value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7);
    if (d.length === 0) return "";
    const completo = d.padStart(3, "0");
    const inteiro = completo.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `${inteiro},${completo.slice(-2)}`;
};

export const formatDuration = (minutes: number): string => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    if (h === 0) return `${m} min`;
    return m === 0 ? `${h}h` : `${h}h ${m}min`;
};

/** 86999990000 → (86) 99999-0000. Outros formatos voltam como vieram. */
export const formatPhone = (phone: string): string => {
    const d = phone.replace(/\D/g, "");
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return phone;
};

/** Tamanho de "(86) 99999-0000", o maior telefone mascarado. */
export const PHONE_MASK_MAX_LENGTH = 15;

/**
 * Máscara do telefone enquanto a pessoa digita: "8" → "(8", "8699" → "(86) 99",
 * "8699990000" → "(86) 9999-0000", "86999990000" → "(86) 99999-0000". Fica só com
 * dígitos, descarta o +55 colado na frente e corta no 11º dígito.
 */
export const maskPhone = (value: string): string => {
    let d = value.replace(/\D/g, "");
    if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
    d = d.slice(0, 11);
    if (d.length === 0) return "";
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

/** Tamanho de "01311-000", o CEP mascarado. */
export const CEP_MASK_MAX_LENGTH = 9;

/**
 * Máscara do CEP enquanto a pessoa digita: "01311" → "01311", "013110" → "01311-0",
 * "01311000" → "01311-000". Fica só com dígitos (letras digitadas ou coladas somem) e corta
 * no 8º; o hífen só aparece a partir do 6º dígito, então apagar não deixa "-" sobrando.
 */
export const maskCep = (value: string): string => {
    const d = value.replace(/\D/g, "").slice(0, 8);
    return d.length <= 5 ? d : `${d.slice(0, 5)}-${d.slice(5)}`;
};

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Hoje, 16 Nov", "Amanhã, 17 Nov", "Seg, 23 Nov" ou "Ontem, 15 Nov". */
export const formatDayLabel = (date: Date, now: Date = new Date()): string => {
    const inicio = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const dias = Math.round((inicio(date) - inicio(now)) / 86400000);
    const dia = dias === 0 ? "Hoje" : dias === 1 ? "Amanhã" : dias === -1 ? "Ontem" : DIAS_CURTOS[date.getDay()];
    return `${dia}, ${date.getDate()} ${MESES_CURTOS[date.getMonth()]}`;
};

/** 15:00 */
export const formatTime = (date: Date): string =>
    `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

/** Rótulo do dia no meio de uma frase ("hoje, 27 Nov" em vez de "Hoje, 27 Nov"). */
export const formatDayLabelInline = (date: Date, now: Date = new Date()): string => {
  const rotulo = formatDayLabel(date, now);
  return rotulo.charAt(0).toLowerCase() + rotulo.slice(1);
};
