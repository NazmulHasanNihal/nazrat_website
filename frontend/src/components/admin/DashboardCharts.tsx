import React, { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

interface Order {
  id: string;
  total_amount: number | string;
  status: string;
  created_at: string;
}

interface DashboardChartsProps {
  orders: Order[];
}

const COLORS = {
  Pending: '#eab308', // yellow-500
  Processing: '#3b82f6', // blue-500
  Shipped: '#a855f7', // purple-500
  Delivered: '#22c55e', // green-500
  Cancelled: '#ef4444', // red-500
};

export default function DashboardCharts({ orders }: DashboardChartsProps) {
  // Memoize the data processing for performance
  const { revenueData, statusData } = useMemo(() => {
    if (!orders || orders.length === 0) {
      return { revenueData: [], statusData: [] };
    }

    // --- 1. Process Revenue Over Time (Last 14 Days) ---
    const revenueMap = new Map<string, number>();
    
    // Initialize last 14 days with 0 to ensure continuous line
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      revenueMap.set(dateStr, 0);
    }

    // Map actual orders to dates
    orders.forEach(order => {
      // Only count revenue for non-cancelled orders
      if (order.status !== 'Cancelled') {
        const d = new Date(order.created_at);
        const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        if (revenueMap.has(dateStr)) {
          const currentAmount = revenueMap.get(dateStr) || 0;
          revenueMap.set(dateStr, currentAmount + Number(order.total_amount));
        }
      }
    });

    const formattedRevenueData = Array.from(revenueMap.entries()).map(([date, revenue]) => ({
      date,
      revenue
    }));

    // --- 2. Process Order Status Distribution ---
    const statusCount: Record<string, number> = {
      Pending: 0,
      Processing: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
    };

    orders.forEach(order => {
      if (statusCount[order.status] !== undefined) {
        statusCount[order.status] += 1;
      }
    });

    const formattedStatusData = Object.entries(statusCount)
      .filter(([_, count]) => count > 0)
      .map(([name, value]) => ({
        name,
        value,
        color: COLORS[name as keyof typeof COLORS] || '#8884d8'
      }));

    return { revenueData: formattedRevenueData, statusData: formattedStatusData };
  }, [orders]);

  // Custom tooltip for luxury styling
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-gray-900 border border-gray-700 p-3 rounded-md shadow-xl z-50">
          <p className="text-gray-400 text-xs uppercase tracking-wider mb-1">{label}</p>
          <p className="text-brand-gold font-bold">
            ৳ {payload[0].value.toLocaleString()}
          </p>
        </div>
      );
    }
    return null;
  };

  if (!orders || orders.length === 0) {
    return <div className="text-gray-500 text-sm py-10 text-center">Not enough data to display analytics yet.</div>;
  }

  // To prevent hydration mismatch with recharts in Astro SSR
  const [isMounted, setIsMounted] = React.useState(false);
  React.useEffect(() => setIsMounted(true), []);
  if (!isMounted) return <div className="h-72 w-full animate-pulse bg-gray-800/50 rounded-lg"></div>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      {/* Revenue Line Chart */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-5 lg:col-span-2">
        <h3 className="text-sm font-semibold tracking-wider uppercase text-gray-300 mb-6">Revenue Trend (Last 14 Days)</h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={revenueData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
              <XAxis 
                dataKey="date" 
                stroke="#9ca3af" 
                fontSize={10} 
                tickMargin={10} 
                axisLine={false} 
                tickLine={false} 
              />
              <YAxis 
                stroke="#9ca3af" 
                fontSize={10} 
                tickFormatter={(value) => `৳${value >= 1000 ? (value/1000).toFixed(1) + 'k' : value}`}
                axisLine={false}
                tickLine={false}
                tickMargin={10}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line 
                type="monotone" 
                dataKey="revenue" 
                stroke="#d4af37" 
                strokeWidth={3}
                dot={{ fill: '#0f172a', stroke: '#d4af37', strokeWidth: 2, r: 4 }}
                activeDot={{ fill: '#d4af37', stroke: '#fff', strokeWidth: 2, r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Order Status Pie Chart */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
        <h3 className="text-sm font-semibold tracking-wider uppercase text-gray-300 mb-6">Order Status</h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="45%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
                stroke="none"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', borderRadius: '6px' }}
                itemStyle={{ color: '#fff', fontSize: '12px' }}
              />
              <Legend 
                verticalAlign="bottom" 
                height={36} 
                iconType="circle"
                wrapperStyle={{ fontSize: '12px', color: '#9ca3af' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
