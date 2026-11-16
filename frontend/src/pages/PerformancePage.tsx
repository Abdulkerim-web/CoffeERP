import React, { useState, useEffect } from 'react';
import api from '../lib/api';

interface PerformanceReport {
  timestamp: Date;
  slowQueries: any[];
  indexRecommendations: any[];
  cacheOptimizations: string[];
  databaseOptimizations: string[];
  apiOptimizations: string[];
  score: number;
}

export function PerformancePage() {
  const [report, setReport] = useState<PerformanceReport | null>(null);
  const [slowQueries, setSlowQueries] = useState<any[]>([]);
  const [indexRecs, setIndexRecs] = useState<any[]>([]);
  const [resources, setResources] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'queries' | 'indexes' | 'resources'>('overview');

  useEffect(() => {
    loadPerformanceData();
  }, []);

  const loadPerformanceData = async () => {
    try {
      setLoading(true);
      const [reportRes, queriesRes, indexRes, resourcesRes] = await Promise.all([
        api.get('/performance/report'),
        api.get('/performance/queries/slow'),
        api.get('/performance/indexes/recommendations'),
        api.get('/performance/resources'),
      ]);

      setReport(reportRes.data.data);
      setSlowQueries(queriesRes.data.data.queries);
      setIndexRecs(indexRes.data.data.recommendations);
      setResources(resourcesRes.data.data);
    } catch (error) {
      console.error('Error loading performance data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-500">Loading performance data...</p>
      </div>
    );
  }

  const ScoreCard = ({ score }: { score: number }) => {
    const getColor = (s: number) => {
      if (s >= 85) return 'text-green-600';
      if (s >= 70) return 'text-yellow-600';
      return 'text-red-600';
    };

    const getLabel = (s: number) => {
      if (s >= 85) return 'Excellent';
      if (s >= 70) return 'Good';
      if (s >= 50) return 'Fair';
      return 'Needs Improvement';
    };

    return (
      <div className="bg-white rounded-lg shadow p-8 text-center">
        <p className="text-gray-600 text-sm font-medium mb-4">Performance Score</p>
        <div className={`text-6xl font-bold ${getColor(score)} mb-2`}>{score}</div>
        <p className="text-gray-600">{getLabel(score)}</p>
        <div className="mt-6 bg-gray-200 rounded-full h-2">
          <div
            className={`h-2 rounded-full ${getColor(score).replace('text', 'bg')}`}
            style={{ width: `${score}%` }}
          />
        </div>
      </div>
    );
  };

  const IssueCard = ({ severity, title, count }: { severity: 'high' | 'medium' | 'low'; title: string; count: number }) => {
    const severityColors = {
      high: 'bg-red-100 text-red-800',
      medium: 'bg-yellow-100 text-yellow-800',
      low: 'bg-blue-100 text-blue-800',
    };

    return (
      <div className={`p-4 rounded-lg ${severityColors[severity]}`}>
        <p className="font-semibold">{title}</p>
        <p className="text-2xl font-bold mt-2">{count}</p>
      </div>
    );
  };

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Performance Optimization</h1>
        <p className="text-gray-600">Monitor and optimize system performance</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b">
        {(['overview', 'queries', 'indexes', 'resources'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium ${
              activeTab === tab
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && report && (
        <div>
          {/* Score */}
          <div className="mb-8">
            <ScoreCard score={report.score} />
          </div>

          {/* Issues Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <IssueCard
              severity="high"
              title="Slow Queries"
              count={report.slowQueries.length}
            />
            <IssueCard
              severity="medium"
              title="Missing Indexes"
              count={report.indexRecommendations.filter((r) => r.priority === 'HIGH').length}
            />
            <IssueCard
              severity="low"
              title="Optimization Opportunities"
              count={report.apiOptimizations.length}
            />
          </div>

          {/* Cache Optimizations */}
          <div className="bg-white rounded-lg shadow p-6 mb-8">
            <h2 className="text-lg font-bold mb-4">Cache Optimizations</h2>
            <ul className="space-y-3">
              {report.cacheOptimizations.map((opt, i) => (
                <li key={i} className="flex items-start">
                  <span className="text-green-600 mr-3 font-bold">✓</span>
                  <span className="text-gray-700">{opt}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Database Optimizations */}
          <div className="bg-white rounded-lg shadow p-6 mb-8">
            <h2 className="text-lg font-bold mb-4">Database Optimizations</h2>
            <ul className="space-y-3">
              {report.databaseOptimizations.slice(0, 5).map((opt, i) => (
                <li key={i} className="flex items-start">
                  <span className="text-blue-600 mr-3 font-bold">→</span>
                  <span className="text-gray-700">{opt}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* API Optimizations */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-bold mb-4">API Optimizations</h2>
            <ul className="space-y-3">
              {report.apiOptimizations.slice(0, 5).map((opt, i) => (
                <li key={i} className="flex items-start">
                  <span className="text-purple-600 mr-3 font-bold">→</span>
                  <span className="text-gray-700">{opt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Slow Queries Tab */}
      {activeTab === 'queries' && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-6">Slow Queries Analysis</h2>
          {slowQueries.length === 0 ? (
            <p className="text-gray-500">No slow queries detected in the last 24 hours ✓</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Query</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Avg Duration</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Max Duration</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {slowQueries.map((query, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-6 py-3 text-sm text-gray-600 font-mono truncate">
                        {query.query?.substring(0, 50)}...
                      </td>
                      <td className="px-6 py-3 text-sm text-red-600 font-semibold">
                        {query.avgDuration.toFixed(0)}ms
                      </td>
                      <td className="px-6 py-3 text-sm text-red-600 font-semibold">
                        {query.maxDuration.toFixed(0)}ms
                      </td>
                      <td className="px-6 py-3 text-sm text-gray-600">
                        {query.count} times
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Indexes Tab */}
      {activeTab === 'indexes' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold mb-6">Index Recommendations</h2>
          {indexRecs.map((rec, i) => (
            <div
              key={i}
              className={`p-4 rounded-lg border ${
                rec.priority === 'HIGH'
                  ? 'border-red-300 bg-red-50'
                  : rec.priority === 'MEDIUM'
                    ? 'border-yellow-300 bg-yellow-50'
                    : 'border-blue-300 bg-blue-50'
              }`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold">
                    {rec.table}.{rec.columns.join(', ')}
                  </p>
                  <p className="text-sm text-gray-700 mt-1">{rec.reason}</p>
                </div>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded ${
                    rec.priority === 'HIGH'
                      ? 'bg-red-200 text-red-800'
                      : rec.priority === 'MEDIUM'
                        ? 'bg-yellow-200 text-yellow-800'
                        : 'bg-blue-200 text-blue-800'
                  }`}
                >
                  {rec.priority}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Resources Tab */}
      {activeTab === 'resources' && resources && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Memory */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-bold mb-4">Memory Usage</h3>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Heap Used</p>
                <p className="text-2xl font-bold text-blue-600">{resources.memory.heapUsed} MB</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Heap Total</p>
                <p className="text-2xl font-bold text-blue-600">{resources.memory.heapTotal} MB</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">RSS (Total Memory)</p>
                <p className="text-2xl font-bold text-blue-600">{resources.memory.rss} MB</p>
              </div>
            </div>
          </div>

          {/* Uptime */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-bold mb-4">Uptime</h3>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Total Uptime</p>
                <p className="text-2xl font-bold text-green-600">{resources.uptime.formatted}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Seconds</p>
                <p className="text-2xl font-bold text-green-600">{resources.uptime.seconds}s</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
