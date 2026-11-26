
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import "../styles/risk-analytics.css";

function formatDate(value) {
    return new Date(value).toLocaleString([], {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function RiskTrendChart({ history }) {
    const width = 900;
    const height = 340;
    const padding = { top: 25, right: 35, bottom: 65, left: 65 };

    const points = useMemo(() => {
        if (!history.length) return [];

        const scores = history.map(item => Number(item.risk_score) * 100);
        const min = Math.max(0, Math.floor(Math.min(...scores) / 10) * 10 - 10);
        const max = Math.min(100, Math.ceil(Math.max(...scores) / 10) * 10 + 10);
        const range = Math.max(max - min, 10);

        return history.map((item, index) => ({
            ...item,
            x: padding.left +
                (history.length === 1
                    ? (width - padding.left - padding.right) / 2
                    : index * (width - padding.left - padding.right) / (history.length - 1)),
            y: padding.top +
                ((max - Number(item.risk_score) * 100) / range) *
                (height - padding.top - padding.bottom),
            score: Number(item.risk_score) * 100
        }));
    }, [history]);

    if (!points.length) {
        return <div className="risk-chart-empty">No risk history available yet.</div>;
    }

    const scores = points.map(point => point.score);
    const min = Math.max(0, Math.floor(Math.min(...scores) / 10) * 10 - 10);
    const max = Math.min(100, Math.ceil(Math.max(...scores) / 10) * 10 + 10);
    const range = Math.max(max - min, 10);

    const chartBottom = height - padding.bottom;
    const chartRight = width - padding.right;

    const line = points
        .map((point, index) =>
            `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
        )
        .join(" ");

    return (
        <div className="risk-chart-container">
            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="risk-line-chart"
                role="img"
                aria-label="Project dynamic risk score over time"
            >
                {[0, 1, 2, 3, 4].map(index => {
                    const value = min + (range * index) / 4;
                    const y = padding.top +
                        (height - padding.top - padding.bottom) * (1 - index / 4);

                    return (
                        <g key={index}>
                            <line
                                x1={padding.left}
                                y1={y}
                                x2={chartRight}
                                y2={y}
                                className="risk-grid-line"
                            />
                            <text
                                x={padding.left - 12}
                                y={y + 4}
                                textAnchor="end"
                                className="risk-axis-label"
                            >
                                {Math.round(value)}%
                            </text>
                        </g>
                    );
                })}

                <line
                    x1={padding.left}
                    y1={padding.top}
                    x2={padding.left}
                    y2={chartBottom}
                    className="risk-axis-line"
                />

                <line
                    x1={padding.left}
                    y1={chartBottom}
                    x2={chartRight}
                    y2={chartBottom}
                    className="risk-axis-line"
                />

                <path d={line} className="risk-line" />

                {points.map((point, index) => (
                    <g key={point.id || index}>
                        <circle
                            cx={point.x}
                            cy={point.y}
                            r="5"
                            className="risk-point"
                        >
                            <title>
                                {`${point.score.toFixed(2)}% — ${formatDate(point.calculated_at)}`}
                            </title>
                        </circle>

                        {(index === 0 ||
                            index === points.length - 1 ||
                            index === Math.floor(points.length / 2)) && (
                            <text
                                x={point.x}
                                y={chartBottom + 25}
                                textAnchor="middle"
                                className="risk-axis-label"
                            >
                                {new Date(point.calculated_at).toLocaleDateString([], {
                                    day: "2-digit",
                                    month: "short"
                                })}
                            </text>
                        )}
                    </g>
                ))}

                <text
                    x={width / 2}
                    y={height - 8}
                    textAnchor="middle"
                    className="risk-axis-title"
                >
                    Calculation date
                </text>

                <text
                    x="18"
                    y={height / 2}
                    textAnchor="middle"
                    transform={`rotate(-90 18 ${height / 2})`}
                    className="risk-axis-title"
                >
                    Dynamic risk score
                </text>
            </svg>
        </div>
    );
}

export default function RiskAnalytics({
    projectId,
    role = "manager",
    subjectId = null,
    onBack
}) {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        async function loadHistory() {
            try {
                setLoading(true);
                setError("");

                const params = new URLSearchParams({ view: role });

                if (subjectId) {
                    params.set("subject_id", subjectId);
                }

                const result = await apiRequest(
                    `/api/project/${encodeURIComponent(projectId)}/risk-history?${params}`
                );

                if (!result.success) {
                    throw new Error(result.error || "Unable to load risk history.");
                }

                if (active) {
                    setHistory(result.history || []);
                }
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        }

        if (projectId) loadHistory();

        return () => {
            active = false;
        };
    }, [projectId, role, subjectId]);

    const latest = history.length
        ? history[history.length - 1]
        : null;

    const previous = history.length > 1
        ? history[history.length - 2]
        : null;

    const riskPercentage = latest
        ? Number(latest.risk_score) * 100
        : 0;

    const change = latest && previous
        ? (Number(latest.risk_score) - Number(previous.risk_score)) * 100
        : null;

    return (
        <main className="risk-analytics-page">
            <header className="risk-analytics-header">
                <div>
                    <p className="risk-analytics-eyebrow">PROJECT MONITORING</p>
                    <h1>Risk Analytics</h1>
                    <p>Track how project risk changes over time.</p>
                </div>

                <button className="risk-back-button" onClick={onBack}>
                    Back to Project
                </button>
            </header>

            {loading && (
                <div className="risk-analytics-message">
                    Loading risk history...
                </div>
            )}

            {error && (
                <div className="risk-analytics-error">
                    {error}
                </div>
            )}

            {!loading && !error && (
                <>
                    <section className="risk-summary-grid">
                        <article className="risk-summary-card">
                            <span>Current Risk Score</span>
                            <strong>{riskPercentage.toFixed(2)}%</strong>
                        </article>

                        <article className="risk-summary-card">
                            <span>Current Risk Level</span>
                            <strong>{latest?.risk_level || "Unavailable"}</strong>
                        </article>

                        <article className="risk-summary-card">
                            <span>Risk Trend</span>
                            <strong>{latest?.risk_trend || "Unavailable"}</strong>
                        </article>

                        <article className="risk-summary-card">
                            <span>Risk Change</span>
                            <strong>
                                {change === null
                                    ? "—"
                                    : `${change > 0 ? "+" : ""}${change.toFixed(2)}%`}
                            </strong>
                        </article>
                    </section>

                    <section className="risk-analytics-section">
                        <div className="risk-section-heading">
                            <div>
                                <h2>Project Risk Trend</h2>
                                <p>Dynamic risk score recorded over time</p>
                            </div>
                            <span>{history.length} records</span>
                        </div>

                        <div className="risk-chart-legend">
                            <span className="risk-legend-dot" />
                            Dynamic project risk
                        </div>

                        <RiskTrendChart history={history} />
                    </section>

                    <section className="risk-summary-grid risk-task-grid">
                        <article className="risk-summary-card">
                            <span>Total Tasks</span>
                            <strong>{latest?.total_task_count ?? 0}</strong>
                        </article>

                        <article className="risk-summary-card">
                            <span>Unfinished Tasks</span>
                            <strong>{latest?.unfinished_task_count ?? 0}</strong>
                        </article>

                        <article className="risk-summary-card">
                            <span>High-risk Tasks</span>
                            <strong>{latest?.high_task_count ?? 0}</strong>
                        </article>

                        <article className="risk-summary-card">
                            <span>Critical-risk Tasks</span>
                            <strong>{latest?.critical_task_count ?? 0}</strong>
                        </article>
                    </section>

                    <section className="risk-analytics-section">
                        <div className="risk-section-heading">
                            <div>
                                <h2>Risk History</h2>
                                <p>Historical dynamic risk calculations</p>
                            </div>
                        </div>

                        {history.length === 0 ? (
                            <div className="risk-chart-empty">
                                No risk history available yet.
                            </div>
                        ) : (
                            <div className="risk-history-table-wrapper">
                                <table className="risk-history-table">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Risk Score</th>
                                            <th>Risk Level</th>
                                            <th>Trend</th>
                                            <th>Unfinished Tasks</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {[...history].reverse().map(item => (
                                            <tr key={item.id}>
                                                <td>{formatDate(item.calculated_at)}</td>
                                                <td>
                                                    {(Number(item.risk_score) * 100).toFixed(2)}%
                                                </td>
                                                <td>{item.risk_level}</td>
                                                <td>{item.risk_trend}</td>
                                                <td>{item.unfinished_task_count}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            )}
        </main>
    );
}
