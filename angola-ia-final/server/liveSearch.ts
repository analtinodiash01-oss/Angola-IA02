export interface LiveSearchSource {
  url: string;
  title?: string;
}

export interface LiveToolResult {
  payload: Record<string, unknown>;
  sources: LiveSearchSource[];
}

const WMO_WEATHER_PT: Record<number, string> = {
  0: 'Céu limpo',
  1: 'Predominantemente limpo',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Nevoeiro',
  48: 'Nevoeiro com geada',
  51: 'Chuvisco fraco',
  53: 'Chuvisco moderado',
  55: 'Chuvisco intenso',
  56: 'Chuvisco congelante fraco',
  57: 'Chuvisco congelante intenso',
  61: 'Chuva fraca',
  63: 'Chuva moderada',
  65: 'Chuva forte',
  66: 'Chuva congelante fraca',
  67: 'Chuva congelante forte',
  71: 'Neve fraca',
  73: 'Neve moderada',
  75: 'Neve forte',
  77: 'Grãos de neve',
  80: 'Aguaceiros fracos',
  81: 'Aguaceiros moderados',
  82: 'Aguaceiros fortes',
  85: 'Aguaceiros de neve fracos',
  86: 'Aguaceiros de neve fortes',
  95: 'Trovoada',
  96: 'Trovoada com granizo fraco',
  99: 'Trovoada com granizo forte',
};

const TIMEZONE_DEFAULT_CITY: Record<string, string> = {
  'Africa/Luanda': 'Luanda',
  'Africa/Maputo': 'Maputo',
  'Africa/Sao_Tome': 'São Tomé',
  'Atlantic/Cape_Verde': 'Praia',
  'Africa/Bissau': 'Bissau',
  'Africa/Johannesburg': 'Joanesburgo',
  'Europe/Lisbon': 'Lisboa',
  'Europe/London': 'Londres',
  'Europe/Paris': 'Paris',
  'Europe/Madrid': 'Madrid',
  'America/Sao_Paulo': 'São Paulo',
  'America/Bahia': 'Salvador',
  'America/Fortaleza': 'Fortaleza',
  'America/Recife': 'Recife',
  'America/Manaus': 'Manaus',
  'America/New_York': 'Nova Iorque',
  'America/Los_Angeles': 'Los Angeles',
  'Asia/Tokyo': 'Tóquio',
  'Asia/Shanghai': 'Pequim',
  'Asia/Dubai': 'Dubai',
};

const CITY_TIMEZONES: Record<string, { label: string; tz: string }> = {
  luanda: { label: 'Luanda, Angola', tz: 'Africa/Luanda' },
  angola: { label: 'Luanda, Angola', tz: 'Africa/Luanda' },
  benguela: { label: 'Benguela, Angola', tz: 'Africa/Luanda' },
  huambo: { label: 'Huambo, Angola', tz: 'Africa/Luanda' },
  lobito: { label: 'Lobito, Angola', tz: 'Africa/Luanda' },
  lubango: { label: 'Lubango, Angola', tz: 'Africa/Luanda' },
  cabinda: { label: 'Cabinda, Angola', tz: 'Africa/Luanda' },
  lisboa: { label: 'Lisboa, Portugal', tz: 'Europe/Lisbon' },
  porto: { label: 'Porto, Portugal', tz: 'Europe/Lisbon' },
  portugal: { label: 'Lisboa, Portugal', tz: 'Europe/Lisbon' },
  brasil: { label: 'Brasília, Brasil', tz: 'America/Sao_Paulo' },
  brasilia: { label: 'Brasília, Brasil', tz: 'America/Sao_Paulo' },
  'sao paulo': { label: 'São Paulo, Brasil', tz: 'America/Sao_Paulo' },
  'rio de janeiro': { label: 'Rio de Janeiro, Brasil', tz: 'America/Sao_Paulo' },
  maputo: { label: 'Maputo, Moçambique', tz: 'Africa/Maputo' },
  mocambique: { label: 'Maputo, Moçambique', tz: 'Africa/Maputo' },
  praia: { label: 'Praia, Cabo Verde', tz: 'Atlantic/Cape_Verde' },
  'cabo verde': { label: 'Praia, Cabo Verde', tz: 'Atlantic/Cape_Verde' },
  londres: { label: 'Londres, Reino Unido', tz: 'Europe/London' },
  london: { label: 'Londres, Reino Unido', tz: 'Europe/London' },
  paris: { label: 'Paris, França', tz: 'Europe/Paris' },
  madrid: { label: 'Madrid, Espanha', tz: 'Europe/Madrid' },
  'nova iorque': { label: 'Nova Iorque, EUA', tz: 'America/New_York' },
  'new york': { label: 'Nova Iorque, EUA', tz: 'America/New_York' },
  'los angeles': { label: 'Los Angeles, EUA', tz: 'America/Los_Angeles' },
  toquio: { label: 'Tóquio, Japão', tz: 'Asia/Tokyo' },
  tokyo: { label: 'Tóquio, Japão', tz: 'Asia/Tokyo' },
  pequim: { label: 'Pequim, China', tz: 'Asia/Shanghai' },
  dubai: { label: 'Dubai, Emirados Árabes', tz: 'Asia/Dubai' },
  joanesburgo: { label: 'Joanesburgo, África do Sul', tz: 'Africa/Johannesburg' },
};

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeLookup(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .trim();
}

export function inferDefaultCityFromTimezone(timezone?: string): string {
  if (timezone && TIMEZONE_DEFAULT_CITY[timezone]) {
    return TIMEZONE_DEFAULT_CITY[timezone];
  }
  return 'Luanda';
}

export const liveSearchFunctionTools = [
  {
    type: 'function' as const,
    name: 'get_weather',
    description:
      'Consulta a previsão do tempo REAL e ao vivo para qualquer cidade do mundo (temperatura atual, sensação térmica, umidade, vento, condição climática e previsão para 3 dias). Use sempre que o usuário perguntar sobre clima, tempo, chuva, calor, frio ou temperatura.',
    parameters: {
      type: 'object',
      properties: {
        city: {
          type: 'string',
          description:
            'Nome da cidade (ex: "Luanda", "Benguela", "Huambo", "Lisboa", "São Paulo"). Se o usuário não especificar cidade, passe string vazia.',
        },
      },
      required: ['city'],
    },
  },
  {
    type: 'function' as const,
    name: 'search_web_and_news',
    description:
      'Pesquisa notícias recentes e informações atualizadas da web/enciclopédia em português com fontes reais. Use sempre que o usuário perguntar sobre acontecimentos recentes, notícias, resultados, lançamentos, pessoas, lugares ou fatos que exigem verificação.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Termo de busca objetivo e direto.',
        },
        focus: {
          type: 'string',
          enum: ['news', 'encyclopedia', 'both'],
          description: 'Use "news" para atualidades/notícias, "encyclopedia" para definições/biografias/lugares, ou "both" para busca geral.',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_exchange_rate',
    description:
      'Consulta taxas de câmbio REAIS e atualizadas entre moedas (ex: USD, EUR, AOA/Kwanza, BRL, GBP, ZAR). Use sempre que o usuário perguntar cotação do dólar, euro, kwanza, real ou conversão monetária.',
    parameters: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Código ISO da moeda de origem (ex: "USD", "EUR", "AOA", "BRL").' },
        to: { type: 'string', description: 'Código ISO da moeda de destino (ex: "AOA", "BRL", "EUR", "USD").' },
        amount: { type: 'number', description: 'Valor a converter (padrão 1).' },
      },
      required: ['from', 'to'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_current_datetime',
    description:
      'Retorna a data, dia da semana e hora exata em tempo real para qualquer cidade, país ou fuso horário.',
    parameters: {
      type: 'object',
      properties: {
        location: {
          type: 'string',
          description: 'Cidade, país ou fuso IANA (ex: "Luanda", "Lisboa", "São Paulo", "Africa/Luanda"). Se não especificado, passe string vazia.',
        },
      },
      required: ['location'],
    },
  },
];

const LIVE_TOOL_NAMES = new Set(liveSearchFunctionTools.map((t) => t.name));

export function isLiveSearchTool(name: string): boolean {
  return LIVE_TOOL_NAMES.has(name);
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 7000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AngolaIA/1.0' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 7000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AngolaIA/1.0)' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function executeWeather(rawCity: unknown, userTimezone?: string): Promise<LiveToolResult> {
  const requestedCity = sanitizeText(rawCity, 80);
  const cityToQuery = requestedCity || inferDefaultCityFromTimezone(userTimezone);
  const usedDefaultCity = !requestedCity;

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityToQuery)}&count=1&language=pt&format=json`;
    const geoData = (await fetchJsonWithTimeout(geoUrl)) as {
      results?: Array<{
        name: string;
        admin1?: string;
        country?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
      }>;
    };

    const place = geoData.results?.[0];
    if (!place) {
      return {
        payload: {
          error: `Não foi encontrada a cidade "${cityToQuery}". Peça ao usuário para indicar a cidade ou província.`,
        },
        sources: [],
      };
    }

    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,precipitation` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&forecast_days=3`;

    const weatherData = (await fetchJsonWithTimeout(forecastUrl)) as {
      timezone?: string;
      current?: {
        time?: string;
        temperature_2m?: number;
        apparent_temperature?: number;
        relative_humidity_2m?: number;
        wind_speed_10m?: number;
        weather_code?: number;
        precipitation?: number;
      };
      daily?: {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
      };
    };

    const cur = weatherData.current ?? {};
    const daily = weatherData.daily ?? {};
    const forecast = (daily.time ?? []).map((date, idx) => ({
      date,
      condition: WMO_WEATHER_PT[daily.weather_code?.[idx] ?? -1] ?? 'Variável',
      minC: daily.temperature_2m_min?.[idx],
      maxC: daily.temperature_2m_max?.[idx],
      rainChancePercent: daily.precipitation_probability_max?.[idx],
    }));

    const fullLocation = [place.name, place.admin1, place.country]
      .filter((v, i, arr) => v && arr.indexOf(v) === i)
      .join(', ');

    return {
      payload: {
        location: fullLocation,
        usedDefaultCity,
        timezone: weatherData.timezone ?? place.timezone ?? 'auto',
        observedAt: cur.time,
        current: {
          temperatureC: cur.temperature_2m,
          feelsLikeC: cur.apparent_temperature,
          humidityPercent: cur.relative_humidity_2m,
          windKmh: cur.wind_speed_10m,
          precipitationMm: cur.precipitation ?? 0,
          condition: WMO_WEATHER_PT[cur.weather_code ?? -1] ?? 'Condição não especificada',
        },
        forecast3Days: forecast,
        source: 'Open-Meteo (dados meteorológicos em tempo real)',
      },
      sources: [
        {
          url: `https://open-meteo.com/`,
          title: `Previsão meteorológica — ${place.name} (Open-Meteo)`,
        },
      ],
    };
  } catch (err) {
    return {
      payload: {
        error: `Falha temporária ao consultar meteorologia para "${cityToQuery}": ${
          err instanceof Error ? err.message : 'erro de rede'
        }`,
      },
      sources: [],
    };
  }
}

function parseGoogleNewsRss(xml: string, limit = 5): Array<{
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}> {
  const items: Array<{ title: string; url: string; source: string; publishedAt: string }> = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null && items.length < limit) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const pubDateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const rawLink = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
    const source = sourceMatch ? decodeXmlEntities(sourceMatch[1]) : 'Google Notícias';
    const publishedAt = pubDateMatch ? decodeXmlEntities(pubDateMatch[1]) : '';
    if (!title || !rawLink) continue;
    try {
      const parsed = new URL(rawLink);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        items.push({ title, url: parsed.href, source, publishedAt });
      }
    } catch {
      // skip invalid URL
    }
  }
  return items;
}

async function fetchWikiSummary(query: string): Promise<{
  title: string;
  extract: string;
  url: string;
} | null> {
  const slug = encodeURIComponent(query.trim().replace(/\s+/g, '_'));
  for (const lang of ['pt', 'en']) {
    try {
      const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${slug}`;
      const data = (await fetchJsonWithTimeout(url, 5000)) as {
        type?: string;
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (data?.extract && data.type !== 'no-extract') {
        return {
          title: data.title ?? query,
          extract: data.extract.slice(0, 900),
          url: data.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${slug}`,
        };
      }
    } catch {
      // try next language
    }
  }
  return null;
}

async function executeSearchWebAndNews(rawQuery: unknown, rawFocus: unknown): Promise<LiveToolResult> {
  const query = sanitizeText(rawQuery, 160);
  const focus = rawFocus === 'news' || rawFocus === 'encyclopedia' ? rawFocus : 'both';
  if (!query) {
    return { payload: { error: 'Termo de busca vazio.' }, sources: [] };
  }

  const sources: LiveSearchSource[] = [];
  const resultsPayload: Record<string, unknown> = { query };

  const tasks: Array<Promise<void>> = [];

  if (focus === 'news' || focus === 'both') {
    tasks.push(
      (async () => {
        try {
          const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=pt-PT&gl=AO&ceid=AO:pt-PT`;
          const xml = await fetchTextWithTimeout(rssUrl, 6500);
          const news = parseGoogleNewsRss(xml, 5);
          if (news.length > 0) {
            resultsPayload.news = news;
            for (const item of news.slice(0, 4)) {
              sources.push({ url: item.url, title: `${item.title} (${item.source})` });
            }
          }
        } catch {
          // continue without news if RSS unreachable
        }
      })()
    );
  }

  if (focus === 'encyclopedia' || focus === 'both') {
    tasks.push(
      (async () => {
        const wiki = await fetchWikiSummary(query);
        if (wiki) {
          resultsPayload.encyclopedia = wiki;
          sources.push({ url: wiki.url, title: `Wikipédia — ${wiki.title}` });
        }
      })()
    );
  }

  await Promise.all(tasks);

  if (!resultsPayload.news && !resultsPayload.encyclopedia) {
    return {
      payload: {
        query,
        note: 'Nenhum resultado direto encontrado nas fontes em tempo real. Responda com seu conhecimento geral deixando claro o que pode variar.',
      },
      sources: [],
    };
  }

  return { payload: resultsPayload, sources };
}

async function executeExchangeRate(
  rawFrom: unknown,
  rawTo: unknown,
  rawAmount: unknown
): Promise<LiveToolResult> {
  const from = sanitizeText(rawFrom, 10).toUpperCase().replace(/[^A-Z]/g, '') || 'USD';
  const to = sanitizeText(rawTo, 10).toUpperCase().replace(/[^A-Z]/g, '') || 'AOA';
  const parsedAmount = typeof rawAmount === 'number' && Number.isFinite(rawAmount) && rawAmount > 0
    ? Math.min(rawAmount, 1_000_000_000)
    : 1;

  try {
    const data = (await fetchJsonWithTimeout(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`)) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    };

    if (data.result !== 'success' || !data.rates || typeof data.rates[to] !== 'number') {
      return {
        payload: { error: `Não foi possível obter taxa de câmbio de ${from} para ${to}.` },
        sources: [],
      };
    }

    const rate = data.rates[to];
    const converted = Number((parsedAmount * rate).toFixed(4));
    return {
      payload: {
        from,
        to,
        amount: parsedAmount,
        rate,
        convertedAmount: converted,
        updatedAtUtc: data.time_last_update_utc,
        source: 'ExchangeRate-API (taxa oficial de referência em tempo real)',
      },
      sources: [
        {
          url: 'https://www.exchangerate-api.com/',
          title: `Câmbio ${from}/${to} (ExchangeRate-API)`,
        },
      ],
    };
  } catch (err) {
    return {
      payload: {
        error: `Falha temporária ao consultar câmbio: ${err instanceof Error ? err.message : 'erro de rede'}`,
      },
      sources: [],
    };
  }
}

function executeCurrentDateTime(rawLocation: unknown, userTimezone?: string): LiveToolResult {
  const loc = sanitizeText(rawLocation, 80);
  const normalized = normalizeLookup(loc);
  let targetTz = userTimezone || 'Africa/Luanda';
  let label = loc || targetTz;

  if (loc) {
    if (CITY_TIMEZONES[normalized]) {
      targetTz = CITY_TIMEZONES[normalized].tz;
      label = CITY_TIMEZONES[normalized].label;
    } else {
      try {
        new Intl.DateTimeFormat('pt-PT', { timeZone: loc });
        targetTz = loc;
        label = loc;
      } catch {
        // fallback to userTimezone
      }
    }
  }

  try {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat('pt-PT', {
      timeZone: targetTz,
      dateStyle: 'full',
      timeStyle: 'medium',
    }).format(now);
    return {
      payload: {
        location: label,
        timezone: targetTz,
        localDateTime: formatted,
        isoUtc: now.toISOString(),
      },
      sources: [],
    };
  } catch {
    return {
      payload: {
        location: 'UTC',
        timezone: 'UTC',
        localDateTime: new Date().toUTCString(),
        isoUtc: new Date().toISOString(),
      },
      sources: [],
    };
  }
}

export async function executeLiveSearchTool(
  name: string,
  args: unknown,
  userTimezone?: string
): Promise<LiveToolResult> {
  const obj = (args ?? {}) as Record<string, unknown>;
  if (name === 'get_weather') {
    return executeWeather(obj.city, userTimezone);
  }
  if (name === 'search_web_and_news') {
    return executeSearchWebAndNews(obj.query, obj.focus);
  }
  if (name === 'get_exchange_rate') {
    return executeExchangeRate(obj.from, obj.to, obj.amount);
  }
  if (name === 'get_current_datetime') {
    return executeCurrentDateTime(obj.location, userTimezone);
  }
  return {
    payload: { error: `Ferramenta de busca desconhecida: ${name}` },
    sources: [],
  };
}
