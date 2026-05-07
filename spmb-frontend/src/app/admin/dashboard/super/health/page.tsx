"use client";

import { useState, useEffect, useCallback } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getApiUrl } from "@/lib/api";
import { AdminLayout } from "@/components/admin/admin-layout";
import {
  Activity,
  Database,
  HardDrive,
  Cpu,
  Server,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Users,
  GraduationCap,
  Building2,
  Zap
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

interface HealthStatus {
  status: string;
  timestamp: string;
  services: {
    database: { status: string; latency: number };
    redis: { status: string; latency: number };
    storage: { status: string; usage: string };
  };
  stats: {
    total_users: number;
    total_pendaftar: number;
    total_sekolah: number;
    active_sessions: number;
  };
}

export default function SuperAdminHealth() {
  const { token } = useAdminAuth();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHealth = useCallback(() => {
    setRefreshing(true);
    fetch(getApiUrl("api/v1/admin/super/health"), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch health");
        return res.json();
      })
      .then((data) => setHealth(data.data))
      .catch((err) => console.error("Error fetching health:", err))
      .finally(() => setRefreshing(false));
  }, [token]);

  useEffect(() => {
    if (token) {
      loadHealth();
      if (autoRefresh) {
        const interval = setInterval(loadHealth, 30000);
        return () => clearInterval(interval);
      }
    }
  }, [token, autoRefresh, loadHealth]);

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "healthy":
      case "up":
        return "text-green-500 bg-green-50 border-green-200";
      case "degraded":
        return "text-yellow-500 bg-yellow-50 border-yellow-200";
      default:
        return "text-red-500 bg-red-50 border-red-200";
    }
  };

  const StatusIcon = ({ status }: { status: string }) => {
    switch (status?.toLowerCase()) {
      case "healthy":
      case "up":
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case "degraded":
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      default:
        return <XCircle className="h-5 w-5 text-red-500" />;
    }
  };

  if (!health) {
    return (
      <AdminLayout title="System Health" description="Memuat status sistem...">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="System Health"
      description="Monitoring status server dan layanan sistem real-time"
    >
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-2">
          <Badge variant={health.status === "healthy" ? "default" : "destructive"} className="px-3 py-1">
            {health.status.toUpperCase()}
          </Badge>
          <span className="text-muted-foreground text-sm flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Updated: {new Date(health.timestamp).toLocaleTimeString()}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="auto-refresh"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50"
            />
            <label htmlFor="auto-refresh" className="text-sm font-medium text-gray-700 cursor-pointer">
              Auto Refresh (30s)
            </label>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadHealth}
            disabled={refreshing}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{health.stats.total_users.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Registered accounts</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Pendaftar</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{health.stats.total_pendaftar.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Siswa terdaftar</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sekolah</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{health.stats.total_sekolah.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Sekolah aktif</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{health.stats.active_sessions}</div>
            <p className="text-xs text-muted-foreground">Current users online</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-6">
        {/* Database */}
        <Card className="border-l-4 border-l-blue-500">
          <CardHeader className="pb-2">
            <div className="flex items-center justifying-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Database className="h-5 w-5 text-blue-500" />
                Database
              </CardTitle>
              <StatusIcon status={health.services.database.status} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 mt-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant="outline" className={getStatusColor(health.services.database.status)}>
                  {health.services.database.status.toUpperCase()}
                </Badge>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Latency</span>
                  <span className="font-medium">{health.services.database.latency}ms</span>
                </div>
                <Progress
                  value={Math.min(health.services.database.latency, 100)}
                  className="h-1.5"
                // color logic could be added to progress component if it supported specific color props or standard styles
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Redis */}
        <Card className="border-l-4 border-l-red-500">
          <CardHeader className="pb-2">
            <div className="flex items-center justifying-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="h-5 w-5 text-red-500" />
                Redis Cache
              </CardTitle>
              <StatusIcon status={health.services.redis.status} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 mt-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant="outline" className={getStatusColor(health.services.redis.status)}>
                  {health.services.redis.status.toUpperCase()}
                </Badge>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Latency</span>
                  <span className="font-medium">{health.services.redis.latency}ms</span>
                </div>
                <Progress value={Math.min(health.services.redis.latency * 2, 100)} className="h-1.5" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Storage */}
        <Card className="border-l-4 border-l-emerald-500">
          <CardHeader className="pb-2">
            <div className="flex items-center justifying-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <HardDrive className="h-5 w-5 text-emerald-500" />
                Storage
              </CardTitle>
              <StatusIcon status={health.services.storage.status} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 mt-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant="outline" className={getStatusColor(health.services.storage.status)}>
                  {health.services.storage.status.toUpperCase()}
                </Badge>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Usage</span>
                  <span className="font-medium">{health.services.storage.usage}</span>
                </div>
                <Progress value={parseInt(health.services.storage.usage)} className="h-1.5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

    </AdminLayout>
  );
}
