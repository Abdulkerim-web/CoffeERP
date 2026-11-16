import React, { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../lib/api';

interface SystemMetrics {
  timestamp: Date;
  apiResponseTime: number;
  errorRate: number;
  activeUsers: number;
  databaseConnections: number;
  databaseQueryTime: number;
  memoryUsage: number;
  cpuUsage: number;
  cacheHitRate: number;
  requestsPerSecond: number;
}

interface PerformanceSummary {
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  errorRate: number;
  uptime: number;
  averageActiveUsers: number;
}

export function MonitoringPage() {
  const [metrics, setMetrics] = useState<SystemMetrics[]>([]);
  const [currentMetrics, setCurrentMetrics] = useState<SystemMetrics | null>(null);
  const [summary, setSummary] = useState<PerformanceSummary | null>(null);
  const [errorTrends, setErrorTrends] = useState<any[]>([]);
  const [userAnalytics, setUserAnalytics] = useState<any>(null);
  const [period, setPeriod] = useState<'1h' | '6h' | '24h'>('1h');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, [period]);

  const loadMetrics = async () => {
    try {
      setLoading(true);
      const minutesMap = { '1h': 60, '6h': 360, '24h': 1440 };
      const hoursMap = { '1h': 1, '6h': 6, '24h': 24 };
      const minutes = minutesMap[period];
      const hours = hoursMap[period];

      const [
        currentRes,
        historyRes,
        summaryRes,
        errorsRes,
        usersRes,
      ] = await Promise.all([
        api.get('/monitoring/metrics/current'),
        api.get(`/monitoring/metrics/history?minutes=${minutes}`),
        api.get(`/monitoring/performance/summary?hours=${hours}`),
        api.get(`/monitoring/errors/trends?hours=${hours}`),
        api.get(`/monitoring/analytics/users?hours=${hours}`),
      ]);

      setCurrentMetrics(currentRes.data.data);
      setMetrics(currentRes.data.data);
      setSummary(summaryRes.data.data);
      setErrorTrends(errorsRes.data.data);
      setUserAnalytics(usersRes.data.data);
    } catch (error) {
      console.error('Error loading metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-500">Loading monitoring data...</p>
      </div>
    );
  }

  const MetricCard = ({ title, value, unit, threshold, status }: any) => {
    const isWarning = threshold && value > threshold;
    const statusColor = isWarning ? 'text-red-600' : 'text-green-600';

    return (
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-600 text-sm font-medium">{title}</p>
        <div className="mt-4 flex items-end justify-between">
          <div>
            <p className={`text-3xl font-bold ${statusColor}`}>
              {typeof value === 'number' ? value.toFixed(1) : value}
            </p>
            <p className="text-gray-500 text-xs mt-1">{unit}</p>
          </div>
          {status && (
            <span className={`text-xs px-2 py-1 rounded ${isWarning ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
              {isWarning ? '⚠️ Alert' : '✓ OK'}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">System Monitoring</h1>
        <div className="flex gap-2">
          {(['1h', '6h', '24h'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-2 rounded ${
                period === p
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {currentMetrics && (
          <>
            <MetricCard
              title="API Response Time"
              value={currentMetrics.apiResponseTime}
              unit="ms"
              threshold={200}
              status={true}
            />
            <MetricCard
              title="Error Rate"
              value={currentMetrics.errorRate}
              unit="%"
              threshold={1}
              status={true}
            />
            <MetricCard
              title="Active Users"
              value={currentMetrics.activeUsers}
              unit="users"
            />
            <MetricCard
              title="Database Query Time"
              value={currentMetrics.databaseQueryTime}
              unit="ms"
              threshold={100}
              status={true}
            />
            <MetricCard
              title="Memory Usage"
              value={currentMetrics.memoryUsage}
              unit="MB"
              threshold={800}
              status={true}
            />
            <MetricCard
              title="Cache Hit Rate"
              value={currentMetrics.cacheHitRate}
              unit="%"
            />
          </>
        )}
      </div>

      {/* Performance Summary */}
      {summary && (
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-xl font-bold mb-6">Performance Summary</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-gray-600 text-sm">Average Response Time</p>
              <p className="text-2xl font-bold">{summary.averageResponseTime.toFixed(0)}ms</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">P95 Response Time</p>
              <p className="text-2xl font-bold">{summary.p95ResponseTime.toFixed(0)}ms</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Error Rate</p>
              <p className="text-2xl font-bold">{summary.errorRate.toFixed(2)}%</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">P99 Response Time</p>
              <p className="text-2xl font-bold">{summary.p99ResponseTime.toFixed(0)}ms</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Uptime</p>
              <p className="text-2xl font-bold">{summary.uptime.toFixed(2)}%</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Average Active Users</p>
              <p className="text-2xl font-bold">{summary.averageActiveUsers}</p>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Response Time Chart */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-4">API Response Time Trend</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" />
              <YAxis />
              <Tooltip formatter={(value) => `${(value as number).toFixed(0)}ms`} />
              <Line
                type="monotone"
                dataKey="apiResponseTime"
                stroke="#3b82f6"
                name="Response Time"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Error Rate Chart */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-4">Error Rate Trend</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" />
              <YAxis />
              <Tooltip formatter={(value) => `${(value as number).toFixed(2)}%`} />
              <Line
                type="monotone"
                dataKey="errorRate"
                stroke="#ef4444"
                name="Error Rate"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Active Users Chart */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-4">Active Users</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" />
              <YAxis />
              <Tooltip />
              <Bar
                dataKey="activeUsers"
                fill="#10b981"
                name="Active Users"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Database Query Time Chart */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-4">Database Query Time</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" />
              <YAxis />
              <Tooltip formatter={(value) => `${(value as number).toFixed(0)}ms`} />
              <Line
                type="monotone"
                dataKey="databaseQueryTime"
                stroke="#f59e0b"
                name="Query Time"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Error Trends */}
      {errorTrends.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-lg font-bold mb-4">Error Trends</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={errorTrends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Bar
                yAxisId="left"
                dataKey="errorCount"
                fill="#ef4444"
                name="Error Count"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="errorRate"
                stroke="#3b82f6"
                name="Error Rate %"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* User Analytics */}
      {userAnalytics && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-6">User Analytics</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div>
              <p className="text-gray-600 text-sm">Total Users</p>
              <p className="text-2xl font-bold">{userAnalytics.totalUsers}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Active Users</p>
              <p className="text-2xl font-bold">{userAnalytics.activeUsers}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">New Users</p>
              <p className="text-2xl font-bold text-green-600">{userAnalytics.newUsers}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Returning Users</p>
              <p className="text-2xl font-bold">{userAnalytics.returningUsers}</p>
            </div>
            <div>
              <p className="text-gray-600 text-sm">Avg Session (min)</p>
              <p className="text-2xl font-bold">
                {(userAnalytics.averageSessionDuration / 60).toFixed(0)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
