
import { GoogleGenAI, Type } from "@google/genai";
import { ShotLog } from "../types";

// Always use process.env.API_KEY directly for initialization
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Google Maps groundingを使用してゴルフ場を検索します。
 */
export const searchGolfCourses = async (
  query: string, 
  location?: { latitude: number; longitude: number },
  filters?: { rating?: string; price?: string; difficulty?: string }
) => {
  let filterCriteria = "";
  if (filters) {
    if (filters.rating) filterCriteria += `・評価: ${filters.rating}以上 (Google Maps等のレビュー)\n`;
    if (filters.price) filterCriteria += `・価格帯: ${filters.price}\n`;
    if (filters.difficulty) filterCriteria += `・難易度: ${filters.difficulty}\n`;
  }

  const prompt = location 
    ? `現在地（緯度: ${location.latitude}, 経度: ${location.longitude}）の周辺にある、人気があり評価の高いゴルフ場をいくつか提案してください。
       検索クエリ: 「${query}」
       
       【絞り込み条件】
       ${filterCriteria}
       
       上記の条件を考慮し、条件に合致する場所を優先してください。
       指定がない場合は近接性と人気を重視してください。
       正式名称、住所、およびそのゴルフ場の特徴（選定理由、価格感、難易度など）をリストアップしてください。`
    : `「${query}」というキーワードに関連する日本国内の人気ゴルフ場をいくつか挙げてください。
       
       【絞り込み条件】
       ${filterCriteria}
       
       条件に合致する場所を優先してください。
       住所、正式名称、および特徴（選定理由、価格感、難易度など）を教えてください。`;

  const response = await ai.models.generateContent({
    // Use mapped model names according to guidelines
    model: "gemini-flash-lite-latest",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      tools: [{ googleMaps: {} }],
      toolConfig: {
        retrievalConfig: {
          latLng: location ? {
            latitude: location.latitude,
            longitude: location.longitude
          } : undefined
        }
      }
    },
  });

  const extractionResponse = await ai.models.generateContent({
    model: "gemini-flash-lite-latest",
    contents: [{ parts: [{ text: `以下のテキストから、ゴルフ場の「名前」、「住所」、「緯度(lat)」、「経度(lng)」、「評価(rating)」、「価格帯(price)」、「難易度(difficulty)」、「特徴(description)」をJSON配列で抽出してください。\n\nテキスト: ${response.text}` }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            address: { type: Type.STRING },
            lat: { type: Type.NUMBER },
            lng: { type: Type.NUMBER },
            rating: { type: Type.STRING, description: "Rating score (e.g. 4.5)" },
            price: { type: Type.STRING, description: "Price description (e.g. Standard, High-end)" },
            difficulty: { type: Type.STRING, description: "Difficulty description" },
            description: { type: Type.STRING, description: "Short description of features" }
          },
          required: ["name", "address", "lat", "lng"]
        }
      }
    }
  });

  try {
    return JSON.parse(extractionResponse.text || "[]");
  } catch (e) {
    return [];
  }
};

/**
 * Geminiを使用して音声をテキストに変換します。
 */
export const transcribeAudio = async (audioData: string) => {
  const part = {
    inlineData: {
      mimeType: "audio/wav",
      data: audioData.split(',')[1] || audioData
    }
  };

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ 
      parts: [
        part, 
        { text: "このゴルフに関連するボイスメモを、正確な日本語テキストに変換してください。文字起こししたテキストのみを返してください。" }
      ] 
    }],
  });

  return response.text?.trim() || "";
};

/**
 * 音声認識テキストからラウンド情報を構造化データとして抽出します。
 */
export const parseRoundInfoFromVoice = async (text: string) => {
  const today = new Date().toISOString().split('T')[0];
  const prompt = `
    現在の日時は ${today} です。
    以下のユーザーの発言テキストからゴルフのラウンド情報を抽出し、JSON形式で返してください。
    
    テキスト: "${text}"
    
    【抽出ルール】
    - date: 日付。"YYYY-MM-DD"形式。
      - 「昨日」「先週の日曜日」などの相対表現は、現在日時(${today})を基準に具体的な日付に変換してください。
      - 言及がない場合はnull。
    - courseName: ゴルフ場名。正式名称に近い形に補正してください。不明な場合はnull。
    - region: ゴルフ場の地域や住所（県名や市町村名）。コース名から推測できる場合も補完してください。不明な場合はnull。
    - weather: 天気。文脈から以下のいずれかに分類してください。不明な場合は"sunny"（デフォルト）。
      - "sunny" (晴れ)
      - "cloudy" (曇り)
      - "rainy" (雨)
      - "windy" (強風)
      - "snowy" (雪)
    - partners: 同伴者のリスト。
      - name: 名前
      - score: スコア（数値）。言及がなければnull。
    - myScore: ユーザー自身のスコア（数値）。「スコアは85だった」「85で回った」などの表現から抽出。不明な場合はnull。

    レスポンスはJSON形式のみで返してください。
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          date: { type: Type.STRING, nullable: true },
          courseName: { type: Type.STRING, nullable: true },
          region: { type: Type.STRING, nullable: true },
          weather: { type: Type.STRING, enum: ["sunny", "cloudy", "rainy", "windy", "snowy"], nullable: true },
          partners: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                score: { type: Type.NUMBER, nullable: true }
              }
            },
            nullable: true
          },
          myScore: { type: Type.NUMBER, nullable: true }
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse round info:", e);
    return {};
  }
};

/**
 * アクティブモード用: 1ホールの音声ログ解析
 */
export const parseHoleVoiceLog = async (text: string) => {
  const prompt = `
    ゴルフのラウンド中のユーザーの発言から、このホールのスコアと状況を抽出してください。
    
    テキスト: "${text}"
    
    【抽出ルール】
    - holeNumber: ホール番号（例: "3番" -> 3）。言及がない場合は null。
    - strokes: このホールの総打数（絶対値）。
      - "5点" "5回" "5" -> 5
      - "パー" "ボギー" などの用語の場合は null (後で計算する)
    - relativeScore: パーに対するスコア。用語が使われた場合に使用。
      - "バーディ" -> -1, "パー" -> 0, "ボギー" -> 1, "ダボ" -> 2, "トリプル" -> 3 ...
      - 打数が明示されている場合は null
    - putts: パット数。言及がない場合は null。
    - note: 上記以外の状況メモ（例: "バンカーに入った", "右に曲げた"）。なければ null。

    JSON形式で返してください。
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          holeNumber: { type: Type.NUMBER, nullable: true },
          strokes: { type: Type.NUMBER, nullable: true },
          relativeScore: { type: Type.NUMBER, nullable: true },
          putts: { type: Type.NUMBER, nullable: true },
          note: { type: Type.STRING, nullable: true }
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse hole log:", e);
    return {};
  }
};

/**
 * 画像、テキスト、メタデータに基づいてゴルフパフォーマンスを分析します。
 */
export const analyzeGolfPerformance = async (
  scoreImageData: string | null,
  situationalText: string | null,
  metadata: { date: string; region: string; course: string; weather: string },
  manualStats?: { score: number; putts: number },
  shotLogs?: ShotLog[]
) => {
  let promptText = `
    あなたはPGAツアーレベルの分析能力を持つゴルフコーチAIです。このラウンドのスコアとメモから、改善アドバイスを提供してください。
    出力はすべて日本語で行ってください。
    
    メタデータ:
    コース: ${metadata.course}, 場所: ${metadata.region}, 天候: ${metadata.weather}, 日付: ${metadata.date}
    ユーザーのメモ: ${situationalText || "なし"}
  `;

  if (manualStats) {
    promptText += `
    【重要】ユーザーの手動入力値（これを正とする）:
    合計スコア: ${manualStats.score}
    パット数: ${manualStats.putts}
    `;
  }

  promptText += `
    タスク:
    1. 主要スタッツ（スコア、パット数）を確定する。画像がある場合はそこから読み取る。
    
    2. 【Strokes Gained (SG) の簡易推定】
       入力されたスコア・パット数と「スクラッチゴルファー（スコア72）」を基準に比較し、Strokes Gained Total を算出してください。
       - SG: Total = (72 - 合計スコア) ※プラスなら72より良い、マイナスなら悪い
       
       数値は小数点第2位まで（例: -12.50）。
       
    3. アドバイス等は親しみやすくプロフェッショナルに。メモの内容から、良かった点や次回の課題を具体的に挙げてください。

    レスポンス形式: JSON
  `;

  const parts: any[] = [{ text: promptText }];

  if (scoreImageData) {
    parts.push({
      inlineData: {
        mimeType: "image/png",
        data: scoreImageData.split(',')[1] || scoreImageData
      }
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER },
          putts: { type: Type.NUMBER },
          strokesGained: {
             type: Type.OBJECT,
             properties: {
               total: { type: Type.NUMBER, description: "Total Strokes Gained vs Scratch" },
             },
             required: ["total"]
          },
          summary: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          advice: { type: Type.STRING }
        },
        required: ["score", "summary", "strengths", "weaknesses", "advice", "strokesGained"]
      }
    }
  });

  try {
    const jsonStr = response.text?.trim() || '{}';
    const cleanedJson = jsonStr.replace(/^```json\n?|\n?```$/g, '');
    return JSON.parse(cleanedJson);
  } catch (e) {
    console.error("Failed to parse Gemini response:", e);
    throw new Error("分析レポートの作成に失敗しました。");
  }
};
