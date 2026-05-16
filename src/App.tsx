import React, { useState } from "react";

// ============================================================================
// 1. 型定義 (Types)
// ============================================================================
type RGB = { r: number; g: number; b: number };
type HSL = { h: number; s: number; l: number };

// ============================================================================
// 2. カラーモデル変換 ＆ 計算ロジック
// ============================================================================

// HEX文字列をRGBに変換
const parseHexToRgb = (hex: string): RGB | null => {
    const cleanHex = hex.replace(/^#/, "").trim();
    let fullHex = cleanHex;
    if (cleanHex.length === 3) {
        fullHex = cleanHex
            .split("")
            .map((char) => char + char)
            .join("");
    }
    if (!/^[0-9a-fA-F]{6}$/.test(fullHex)) return null;

    return {
        r: parseInt(fullHex.substring(0, 2), 16),
        g: parseInt(fullHex.substring(2, 4), 16),
        b: parseInt(fullHex.substring(4, 6), 16),
    };
};

// RGBをHEX文字列に変換
const rgbToHex = (r: number, g: number, b: number): string => {
    const toHex = (c: number) => {
        const hex = Math.max(0, Math.min(255, Math.round(c))).toString(16);
        return hex.length === 1 ? "0" + hex : hex;
    };
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

// RGBをHSLに変換
const rgbToHsl = ({ r, g, b }: RGB): HSL => {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r:
                h = (g - b) / d + (g < b ? 6 : 0);
                break;
            case g:
                h = (b - r) / d + 2;
                break;
            case b:
                h = (r - g) / d + 4;
                break;
        }
        h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
};

// HSL を RGB に変換
const hslToRgb = ({ h, s, l }: HSL): RGB => {
    h /= 360;
    s /= 100;
    l /= 100;
    let r = l,
        g = l,
        b = l;

    if (s !== 0) {
        const hue2rgb = (p: number, q: number, t: number) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        };
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
    }
    return { r: r * 255, g: g * 255, b: b * 255 };
};

// WCAG公式の相対輝度計算
const getComponentLuminance = (color8Bit: number): number => {
    const sRGB = color8Bit / 255;
    return sRGB <= 0.04045
        ? sRGB / 12.92
        : Math.pow((sRGB + 0.055) / 1.055, 2.4);
};

const calculateLuminance = ({ r, g, b }: RGB): number => {
    return (
        0.2126 * getComponentLuminance(r) +
        0.7152 * getComponentLuminance(g) +
        0.0722 * getComponentLuminance(b)
    );
};

// 2つのRGBからコントラスト比を計算
const getContrastRatio = (rgb1: RGB, rgb2: RGB): number => {
    const l1 = calculateLuminance(rgb1);
    const l2 = calculateLuminance(rgb2);
    const max = Math.max(l1, l2);
    const min = Math.min(l1, l2);
    return Math.round(((max + 0.05) / (min + 0.05)) * 100) / 100;
};

// ============================================================================
// 3. メイン UI コンポーネント
// ============================================================================
export default function App() {
    // ユーザーが入力するベースカラー
    const [baseHexInput, setBaseHexInput] = useState("#3b82f6");

    // パレット側で選択・検証中の「背景」と「文字」のインデックス
    const [selectedBgIdx, setSelectedBgIdx] = useState<number>(8);
    const [selectedTextIdx, setSelectedTextIdx] = useState<number>(1);

    // ベースカラーのバリデーション
    const baseRgb = parseHexToRgb(baseHexInput);
    const isValidBase = baseRgb !== null;

    // --------------------------------------------------------------------------
    // HSLを利用した等間隔パレット生成（明度を 10% から 90% まで 10% 刻みで9色）
    // --------------------------------------------------------------------------
    const palette: { hex: string; rgb: RGB }[] = [];
    if (isValidBase && baseRgb) {
        const baseHsl = rgbToHsl(baseRgb);
        for (let i = 1; i <= 9; i++) {
            const targetLightness = i * 10;
            const rgb = hslToRgb({
                h: baseHsl.h,
                s: baseHsl.s,
                l: targetLightness,
            });
            palette.push({
                hex: rgbToHex(rgb.r, rgb.g, rgb.b),
                rgb,
            });
        }
    }

    // 現在選択されている検証用の2色を抽出
    const currentBg = palette[selectedBgIdx];
    const currentText = palette[selectedTextIdx];

    // 選択された2色のコントラスト比と合否判定
    let currentRatio = 1;
    let isPassAA = false;
    let isPassAAA = false;

    if (currentBg && currentText) {
        currentRatio = getContrastRatio(currentBg.rgb, currentText.rgb);
        isPassAA = currentRatio >= 4.5;
        isPassAAA = currentRatio >= 7.0;
    }

    return (
        <div style={styles.appContainer}>
            <header style={styles.header}>
                <h1 style={styles.title}>Accessible Palette Pro</h1>
                <p style={styles.subtitle}>
                    1つの色から調和するパレットを生成し、アクセシビリティ（WCAG基準）を総当たりで検証します。
                </p>
            </header>

            <main style={styles.mainLayout}>
                {/* 左側：設定 ＆ パレット生成エリア */}
                <div style={styles.leftColumn}>
                    <section style={styles.card}>
                        <h2 style={styles.cardTitle}>1. ベースカラー入力</h2>
                        <div style={styles.inputRow}>
                            <input
                                type="text"
                                value={baseHexInput}
                                onChange={(e) =>
                                    setBaseHexInput(e.target.value)
                                }
                                maxLength={7}
                                style={styles.textInput}
                                placeholder="#3b82f6"
                            />
                            <input
                                type="color"
                                value={isValidBase ? baseHexInput : "#000000"}
                                onChange={(e) =>
                                    setBaseHexInput(e.target.value)
                                }
                                style={styles.colorPicker}
                            />
                        </div>
                        {!isValidBase && (
                            <p style={styles.errorText}>
                                正しいHEXカラーコードを入力してください
                            </p>
                        )}
                    </section>

                    {isValidBase && palette.length > 0 && (
                        <section style={styles.card}>
                            <h2 style={styles.cardTitle}>
                                2. 生成されたパレット (明度順)
                            </h2>
                            <p style={styles.caption}>
                                クリックして検証する色を選択（左半分をクリックで背景、右半分で文字に設定）
                            </p>

                            <div style={styles.paletteList}>
                                {palette.map((item, idx) => (
                                    <div
                                        key={item.hex}
                                        style={styles.paletteItem}
                                    >
                                        {/* 色のプレビュータイル */}
                                        <div
                                            style={{
                                                ...styles.colorTile,
                                                backgroundColor: item.hex,
                                            }}
                                        />

                                        {/* 情報と選択ボタン */}
                                        <div style={styles.paletteInfo}>
                                            <span style={styles.monoText}>
                                                {item.hex}{" "}
                                                <small>
                                                    ({idx * 10 + 10}%)
                                                </small>
                                            </span>
                                            <div style={styles.btnGroup}>
                                                <button
                                                    onClick={() =>
                                                        setSelectedBgIdx(idx)
                                                    }
                                                    style={{
                                                        ...styles.selectBtn,
                                                        ...(selectedBgIdx ===
                                                        idx
                                                            ? styles.activeBgBtn
                                                            : {}),
                                                    }}
                                                >
                                                    背景に設定
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        setSelectedTextIdx(idx)
                                                    }
                                                    style={{
                                                        ...styles.selectBtn,
                                                        ...(selectedTextIdx ===
                                                        idx
                                                            ? styles.activeTextBtn
                                                            : {}),
                                                    }}
                                                >
                                                    文字に設定
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>

                {/* 右側：シミュレーター ＆ 総当たりマトリクス */}
                <div style={styles.rightColumn}>
                    {isValidBase && currentBg && currentText && (
                        <>
                            {/* リアルタイムプレビュー＆スコア */}
                            <section
                                style={{
                                    ...styles.previewCard,
                                    backgroundColor: currentBg.hex,
                                    color: currentText.hex,
                                }}
                            >
                                <div style={styles.previewHeader}>
                                    <span>
                                        Contrast Score:{" "}
                                        <strong>{currentRatio} : 1</strong>
                                    </span>
                                    <div style={styles.badgeRow}>
                                        <span
                                            style={{
                                                ...styles.badge,
                                                backgroundColor: isPassAA
                                                    ? "#10b981"
                                                    : "#ef4444",
                                            }}
                                        >
                                            AA: {isPassAA ? "PASS" : "FAIL"}
                                        </span>
                                        <span
                                            style={{
                                                ...styles.badge,
                                                backgroundColor: isPassAAA
                                                    ? "#10b981"
                                                    : "#ef4444",
                                            }}
                                        >
                                            AAA: {isPassAAA ? "PASS" : "FAIL"}
                                        </span>
                                    </div>
                                </div>

                                <hr
                                    style={{
                                        borderColor: currentText.hex,
                                        opacity: 0.2,
                                        margin: "16px 0",
                                    }}
                                />

                                <h3 style={styles.previewTitle}>
                                    可視性シミュレーター
                                </h3>
                                <p style={styles.previewBody}>
                                    背景: {currentBg.hex} ｜ 文字:{" "}
                                    {currentText.hex} で表示しています。
                                    明度差を綺麗にコントロールしたHSLパレットを使用しているため、濁りのないシームレスなデザイン検証が可能です。
                                </p>
                            </section>

                            {/* 総当たり組み合わせマトリクス */}
                            <section style={styles.card}>
                                <h2 style={styles.cardTitle}>
                                    3. パレット内 総当たり判定マトリクス
                                </h2>
                                <p style={styles.caption}>
                                    縦軸＝背景色 ✕
                                    横軸＝文字色。丸印の組み合わせがアクセシビリティ合格（AA基準以上）です。マトリクスのセルをクリックすると、その組み合わせをシミュレーターに反映できます。
                                </p>

                                <div style={styles.matrixWrapper}>
                                    <table style={styles.matrixTable}>
                                        <thead>
                                            <tr>
                                                <th
                                                    style={
                                                        styles.tableHeaderCorner
                                                    }
                                                >
                                                    BG ＼ TEXT
                                                </th>
                                                {palette.map((item, idx) => (
                                                    <th
                                                        key={`th-${idx}`}
                                                        style={
                                                            styles.tableHeaderCell
                                                        }
                                                    >
                                                        <div
                                                            style={{
                                                                ...styles.miniTile,
                                                                backgroundColor:
                                                                    item.hex,
                                                            }}
                                                            title={item.hex}
                                                        />
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {palette.map((bgItem, bgIdx) => (
                                                <tr key={`tr-${bgIdx}`}>
                                                    <td
                                                        style={
                                                            styles.tableRowHeaderCell
                                                        }
                                                    >
                                                        <div
                                                            style={{
                                                                ...styles.miniTile,
                                                                backgroundColor:
                                                                    bgItem.hex,
                                                            }}
                                                            title={bgItem.hex}
                                                        />
                                                    </td>
                                                    {palette.map(
                                                        (textItem, textIdx) => {
                                                            const ratio =
                                                                getContrastRatio(
                                                                    bgItem.rgb,
                                                                    textItem.rgb,
                                                                );
                                                            const pass =
                                                                ratio >= 4.5;
                                                            const isCurrentMatch =
                                                                bgIdx ===
                                                                    selectedBgIdx &&
                                                                textIdx ===
                                                                    selectedTextIdx;

                                                            return (
                                                                <td
                                                                    key={`td-${bgIdx}-${textIdx}`}
                                                                    onClick={() => {
                                                                        setSelectedBgIdx(
                                                                            bgIdx,
                                                                        );
                                                                        setSelectedTextIdx(
                                                                            textIdx,
                                                                        );
                                                                    }}
                                                                    style={{
                                                                        ...styles.matrixCell,
                                                                        backgroundColor:
                                                                            isCurrentMatch
                                                                                ? "#2563eb"
                                                                                : pass
                                                                                  ? "#161e2e"
                                                                                  : "#1a1315",
                                                                        borderColor:
                                                                            isCurrentMatch
                                                                                ? "#3b82f6"
                                                                                : "#262b38",
                                                                    }}
                                                                    title={`背景: ${bgItem.hex}\n文字: ${textItem.hex}\n比率: ${ratio}:1`}
                                                                >
                                                                    <span
                                                                        style={{
                                                                            color: pass
                                                                                ? "#10b981"
                                                                                : "#ef4444",
                                                                            fontWeight:
                                                                                "bold",
                                                                        }}
                                                                    >
                                                                        {pass
                                                                            ? "●"
                                                                            : "×"}
                                                                    </span>
                                                                </td>
                                                            );
                                                        },
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}

// ============================================================================
// 4. スタイリング
// ============================================================================
const styles: { [key: string]: React.CSSProperties } = {
    appContainer: {
        maxWidth: "1200px",
        margin: "0 auto",
        padding: "40px 20px",
        backgroundColor: "#0d0e12",
        color: "#f1f5f9",
        fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        minHeight: "100vh",
    },
    header: {
        borderBottom: "1px solid #262b38",
        paddingBottom: "20px",
        marginBottom: "32px",
    },
    title: {
        margin: "0 0 8px 0",
        fontSize: "2.25rem",
        fontWeight: 800,
        letterSpacing: "-0.025em",
    },
    subtitle: {
        margin: 0,
        color: "#94a3b8",
        lineHeight: 1.5,
    },
    mainLayout: {
        display: "grid",
        gridTemplateColumns: "1fr 1.2fr",
        gap: "32px",
    },
    leftColumn: { display: "flex", flexDirection: "column", gap: "24px" },
    rightColumn: { display: "flex", flexDirection: "column", gap: "24px" },
    card: {
        backgroundColor: "#161920",
        border: "1px solid #262b38",
        borderRadius: "12px",
        padding: "24px",
    },
    cardTitle: {
        margin: "0 0 12px 0",
        fontSize: "1.25rem",
        fontWeight: 700,
    },
    caption: {
        margin: "0 0 16px 0",
        fontSize: "0.85rem",
        color: "#94a3b8",
    },
    inputRow: {
        display: "flex",
        gap: "12px",
        height: "48px",
    },
    textInput: {
        flex: 1,
        backgroundColor: "#0d0e12",
        border: "2px solid #262b38",
        borderRadius: "8px",
        color: "#f1f5f9",
        padding: "0 16px",
        fontSize: "1rem",
        fontFamily: "monospace",
        outline: "none",
    },
    colorPicker: {
        width: "60px",
        height: "100%",
        border: "none",
        backgroundColor: "transparent",
        cursor: "pointer",
    },
    errorText: {
        margin: "8px 0 0 0",
        color: "#ef4444",
        fontSize: "0.875rem",
        fontWeight: "bold",
    },
    paletteList: {
        display: "flex",
        flexDirection: "column",
        gap: "12px",
    },
    paletteItem: {
        display: "flex",
        alignItems: "center",
        gap: "16px",
        backgroundColor: "#0d0e12",
        padding: "12px",
        borderRadius: "8px",
        border: "1px solid #262b38",
    },
    colorTile: {
        width: "48px",
        height: "48px",
        borderRadius: "6px",
        border: "1px solid rgba(255,255,255,0.1)",
    },
    paletteInfo: {
        flex: 1,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "8px",
    },
    monoText: {
        fontFamily: "monospace",
        fontSize: "0.95rem",
    },
    btnGroup: {
        display: "flex",
        gap: "8px",
    },
    selectBtn: {
        backgroundColor: "#161920",
        border: "1px solid #262b38",
        color: "#94a3b8",
        padding: "6px 12px",
        borderRadius: "4px",
        cursor: "pointer",
        fontSize: "0.8rem",
        transition: "all 0.15s ease",
    },
    activeBgBtn: {
        backgroundColor: "#2563eb",
        color: "#ffffff",
        borderColor: "#3b82f6",
    },
    activeTextBtn: {
        backgroundColor: "#059669",
        color: "#ffffff",
        borderColor: "#10b981",
    },
    previewCard: {
        borderRadius: "12px",
        padding: "32px",
        border: "1px solid #262b38",
        minHeight: "200px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        transition: "background-color 0.2s, color 0.2s",
    },
    previewHeader: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: "0.9rem",
    },
    badgeRow: { display: "flex", gap: "8px" },
    badge: {
        color: "#ffffff",
        padding: "4px 8px",
        borderRadius: "4px",
        fontSize: "0.75rem",
        fontWeight: "bold",
    },
    previewTitle: {
        margin: "0 0 12px 0",
        fontSize: "1.5rem",
        fontWeight: "bold",
    },
    previewBody: { margin: 0, fontSize: "1rem", lineHeight: 1.6 },
    matrixWrapper: {
        overflowX: "auto",
        backgroundColor: "#0d0e12",
        padding: "16px",
        borderRadius: "8px",
        border: "1px solid #262b38",
    },
    matrixTable: {
        width: "100%",
        borderCollapse: "collapse",
        textAlign: "center",
    },
    tableHeaderCorner: {
        fontSize: "0.7rem",
        color: "#94a3b8",
        padding: "8px",
        borderBottom: "1px solid #262b38",
        borderRight: "1px solid #262b38",
    },
    tableHeaderCell: {
        padding: "6px",
        borderBottom: "1px solid #262b38",
    },
    tableRowHeaderCell: {
        padding: "6px",
        borderRight: "1px solid #262b38",
        display: "flex",
        justifyContent: "center",
    },
    miniTile: {
        width: "20px",
        height: "20px",
        borderRadius: "4px",
        border: "1px solid rgba(255,255,255,0.1)",
    },
    matrixCell: {
        border: "1px solid #262b38",
        padding: "10px 0",
        cursor: "pointer",
        fontSize: "0.9rem",
        transition: "all 0.1s ease",
    },
};