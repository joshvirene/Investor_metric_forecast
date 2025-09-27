import React, { useState, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, Area, AreaChart, ComposedChart } from 'recharts';
import { Calculator, TrendingUp, DollarSign, Users, Settings, BarChart3, AlertTriangle, Target } from 'lucide-react';

const RevenueProjectionApp = () => {
  
  const CurrencyInput = ({ value: initialValue = "", onChange, className = "", placeholder = "$0" }) => {
    const [value, setValue] = useState(initialValue);

    const handleChange = (e) => {
      let inputValue = e.target.value;
      let numericValue = inputValue.replace(/[^\d.]/g, "");
      const parts = numericValue.split(".");
      if (parts.length > 2) {
        numericValue = parts[0] + "." + parts.slice(1).join("");
      }
      const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      const formatted = "$" + (parts[1] !== undefined ? integerPart + "." + parts[1] : integerPart);
      setValue(formatted);
      if (onChange) {
        const rawNumber = parseFloat(numericValue) || 0;
        onChange(rawNumber);
      }
    };

    return (
      <input
        type="text"
        value={value}
        onChange={handleChange}
        className={className}
        placeholder={placeholder}
      />
    );
  };

  const [activeTab, setActiveTab] = useState('simple');
  const [showConfidenceInterval, setShowConfidenceInterval] = useState(true);
  
  const [simpleParams, setSimpleParams] = useState({
    years: 5,
    initialRevenue: 1000000,
    growthMean: 0.05,
    growthStd: 0.02,
    grossMarginMean: 0.6,
    grossMarginStd: 0.05,
    opexMean: 400000,
    opexStd: 50000,
    discountRate: 0.1,
    distributionRate: 0.5,
    simulations: 2000,
    marketSaturation: 10000000,
    seasonalityAmplitude: 0.1,
    correlationStrength: 0.3
  });

  const [customerParams, setCustomerParams] = useState({
    months: 60,
    startingCustomers: 50,
    monthlyNewCustomers: 20,
    churnRateBase: 0.03,
    churnRateGrowthSensitivity: 0.1,
    pricePerCustomer: 100,
    cac: 200,
    opex: 20000,
    grossMargin: 0.8,
    startingCash: 500000,
    discountRate: 0.12,
    investorEquityShare: 0.2,
    simulations: 2000,
    marketSaturation: 5000,
    priceElasticity: 0.05
  });

  const handleParamChange = (paramType, field, value) => {
    if (paramType === "simple") {
      setSimpleParams((prev) => ({ ...prev, [field]: value }));
    } else if (paramType === "customer") {
      setCustomerParams((prev) => ({ ...prev, [field]: value }));
    }
  };

  // Box-Muller transformation for normal distribution
  const normalRandom = (mean = 0, std = 1) => {
    let u = 0;
    let v = 0;
    while(u === 0) u = Math.random();
    while(v === 0) v = Math.random();
    const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    return z * std + mean;
  };

  // Correlated random variables
  const correlatedNormals = (mean1, std1, mean2, std2, correlation) => {
    const z1 = normalRandom();
    const z2 = normalRandom();
    
    const x1 = mean1 + std1 * z1;
    const x2 = mean2 + std2 * (correlation * z1 + Math.sqrt(1 - correlation * correlation) * z2);
    
    return [x1, x2];
  };

  // Enhanced Simple Revenue Model
  const runSimpleProjection = (params) => {
    const { years, initialRevenue, growthMean, growthStd, grossMarginMean, grossMarginStd, 
            opexMean, opexStd, discountRate, distributionRate, simulations, 
            marketSaturation, seasonalityAmplitude, correlationStrength } = params;
    
    const quarters = years * 4;
    const results = [];
    
    for (let sim = 0; sim < simulations; sim++) {
      let revenue = initialRevenue;
      let cumulativeGrowth = 1;
      
      // Economic cycle factor (affects multiple variables)
      const economicCycle = normalRandom(0, 0.3);
      
      for (let q = 0; q < quarters; q++) {
        // Seasonal adjustment
        const seasonalFactor = 1 + seasonalityAmplitude * Math.sin(2 * Math.PI * q / 4);
        
        // Correlated growth and margin (bad times = low growth + low margins)
        const [growth, grossMargin] = correlatedNormals(
          growthMean + economicCycle * 0.02, growthStd,
          grossMarginMean + economicCycle * 0.05, grossMarginStd,
          correlationStrength
        );
        
        // Market saturation effect
        const saturationFactor = Math.max(0.1, 1 - (revenue / marketSaturation));
        const adjustedGrowth = Math.max(-0.5, Math.min(0.5, growth * saturationFactor));
        
        // OpEx correlation with growth (scaling costs)
        const opexGrowthFactor = 1 + Math.max(0, adjustedGrowth) * 2;
        const opex = Math.max(0, normalRandom(opexMean * opexGrowthFactor, opexStd));
        
        revenue *= (1 + adjustedGrowth) * seasonalFactor;
        cumulativeGrowth *= (1 + adjustedGrowth);
        
        const clampedGrossMargin = Math.max(0.1, Math.min(0.95, grossMargin));
        const grossProfit = revenue * clampedGrossMargin;
        const ebitda = Math.max(0, grossProfit - opex);
        
        const discountFactor = Math.pow(1 + discountRate/4, q + 1);
        const npv = ebitda / discountFactor;
        const cashDist = ebitda * distributionRate;
        
        results.push({
          simulation: sim,
          quarter: q + 1,
          year: Math.ceil((q + 1) / 4),
          revenue,
          grossProfit,
          ebitda,
          npv,
          cashDist,
          cumulativeGrowth,
          saturationFactor,
          economicCycle
        });
      }
    }
    
    return results;
  };

  // Enhanced Customer-Based Model
  const runCustomerProjection = (params) => {
    const { months, startingCustomers, monthlyNewCustomers, churnRateBase, churnRateGrowthSensitivity,
            pricePerCustomer, cac, opex, grossMargin, startingCash, discountRate, investorEquityShare, 
            simulations, marketSaturation, priceElasticity } = params;
    
    const results = [];
    
    for (let sim = 0; sim < simulations; sim++) {
      let customers = startingCustomers;
      let cumulativeCash = startingCash;
      let cumulativeCAC = 0;
      let cumulativeRevenue = 0;
      
      // Market conditions for this simulation
      const marketGrowthFactor = normalRandom(1, 0.2);
      const competitiveIntensity = Math.random() * 0.5 + 0.5;
      
      for (let month = 1; month <= months; month++) {
        // Market saturation effect
        const saturationEffect = Math.max(0.1, 1 - (customers / marketSaturation));
        
        // Dynamic churn based on growth rate and competition
        const growthRate = month > 1 ? (customers / results[results.length-1]?.customers || 1) - 1 : 0;
        const dynamicChurn = churnRateBase + (churnRateGrowthSensitivity * Math.abs(growthRate)) + 
                           (competitiveIntensity - 1) * 0.02;
        const churnRate = Math.max(0.005, Math.min(0.15, normalRandom(dynamicChurn, 0.01)));
        
        // Customer acquisition with market effects
        const marketAdjustedAcquisition = monthlyNewCustomers * marketGrowthFactor * saturationEffect;
        const newCustomers = Math.max(0, normalRandom(marketAdjustedAcquisition, marketAdjustedAcquisition * 0.3));
        
        const retainedCustomers = customers * (1 - churnRate);
        customers = retainedCustomers + newCustomers;
        
        // Dynamic pricing based on customer base size (economies of scale)
        const scaleFactor = Math.max(0.8, 1 - (customers / marketSaturation) * priceElasticity);
        const dynamicPrice = pricePerCustomer * scaleFactor;
        
        const revenue = customers * dynamicPrice;
        const grossProfit = revenue * grossMargin;
        
        // CAC efficiency decreases as market saturates
        const cacMultiplier = 1 + (1 - saturationEffect) * 2;
        const monthlyCac = newCustomers * cac * cacMultiplier;
        cumulativeCAC += monthlyCac;
        cumulativeRevenue += revenue;
        
        // OpEx scaling with customer base
        const scaledOpex = opex * (1 + Math.log(1 + customers / startingCustomers) * 0.1);
        
        const ebitda = grossProfit - monthlyCac - scaledOpex;
        const cashflow = ebitda;
        cumulativeCash += cashflow;
        
        const discountFactor = Math.pow(1 + discountRate/12, month);
        const npv = cashflow / discountFactor;
        
        const investorDist = Math.max(0, cashflow) * investorEquityShare;
        const shareholderDist = Math.max(0, cashflow) * (1 - investorEquityShare);
        
        // Key SaaS metrics
        const ltv = (dynamicPrice * 12) / (churnRate * 12) * grossMargin;
        const ltvCacRatio = ltv / (cac * cacMultiplier);
        const paybackMonths = (cac * cacMultiplier) / (dynamicPrice * grossMargin);
        const monthlyBurnRate = Math.min(0, cashflow);
        
        results.push({
          simulation: sim,
          month,
          quarter: Math.ceil(month / 3),
          year: Math.ceil(month / 12),
          customers: Math.round(customers),
          newCustomers: Math.round(newCustomers),
          churnRate,
          revenue,
          grossProfit,
          ebitda,
          cashflow,
          cumulativeCash,
          npv,
          investorDist,
          shareholderDist,
          ltv,
          ltvCacRatio,
          paybackMonths,
          monthlyBurnRate,
          cumulativeCAC,
          cumulativeRevenue,
          saturationEffect
        });
      }
    }
    
    return results;
  };

  // Calculate percentiles for confidence intervals
  const calculatePercentiles = (values, percentiles = [10, 25, 50, 75, 90]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const result = {};
    percentiles.forEach(p => {
      const index = Math.floor((p / 100) * sorted.length);
      result[`p${p}`] = sorted[Math.min(index, sorted.length - 1)];
    });
    return result;
  };

  const simpleProjectionData = useMemo(() => {
    const rawData = runSimpleProjection(simpleParams);
    
    const quarterlyData = {};
    rawData.forEach(row => {
      const key = row.quarter;
      if (!quarterlyData[key]) {
        quarterlyData[key] = {
          quarter: row.quarter,
          year: row.year,
          revenue: [],
          ebitda: [],
          npv: [],
          cashDist: [],
          cumulativeGrowth: [],
          saturationFactor: []
        };
      }
      quarterlyData[key].revenue.push(row.revenue);
      quarterlyData[key].ebitda.push(row.ebitda);
      quarterlyData[key].npv.push(row.npv);
      quarterlyData[key].cashDist.push(row.cashDist);
      quarterlyData[key].cumulativeGrowth.push(row.cumulativeGrowth);
      quarterlyData[key].saturationFactor.push(row.saturationFactor);
    });
    
    return Object.values(quarterlyData).map(q => {
      const revenueStats = calculatePercentiles(q.revenue);
      const ebitdaStats = calculatePercentiles(q.ebitda);
      
      return {
        quarter: `Q${((q.quarter - 1) % 4) + 1} Y${q.year}`,
        quarterNum: q.quarter,
        revenue: q.revenue.reduce((a, b) => a + b, 0) / q.revenue.length,
        ebitda: q.ebitda.reduce((a, b) => a + b, 0) / q.ebitda.length,
        npv: q.npv.reduce((a, b) => a + b, 0) / q.npv.length,
        cashDist: q.cashDist.reduce((a, b) => a + b, 0) / q.cashDist.length,
        cumulativeGrowth: q.cumulativeGrowth.reduce((a, b) => a + b, 0) / q.cumulativeGrowth.length,
        saturationFactor: q.saturationFactor.reduce((a, b) => a + b, 0) / q.saturationFactor.length,
        revenueP10: revenueStats.p10,
        revenueP90: revenueStats.p90,
        ebitdaP10: ebitdaStats.p10,
        ebitdaP90: ebitdaStats.p90
      };
    });
  }, [simpleParams]);

  const customerProjectionData = useMemo(() => {
    const rawData = runCustomerProjection(customerParams);
    
    const quarterlyData = {};
    rawData.forEach(row => {
      const key = row.quarter;
      if (!quarterlyData[key]) {
        quarterlyData[key] = {
          quarter: row.quarter,
          year: row.year,
          customers: [],
          revenue: [],
          ebitda: [],
          npv: [],
          investorDist: [],
          ltvCacRatio: [],
          paybackMonths: [],
          churnRate: []
        };
      }
      quarterlyData[key].customers.push(row.customers);
      quarterlyData[key].revenue.push(row.revenue * 3);
      quarterlyData[key].ebitda.push(row.ebitda * 3);
      quarterlyData[key].npv.push(row.npv * 3);
      quarterlyData[key].investorDist.push(row.investorDist * 3);
      quarterlyData[key].ltvCacRatio.push(row.ltvCacRatio);
      quarterlyData[key].paybackMonths.push(row.paybackMonths);
      quarterlyData[key].churnRate.push(row.churnRate * 100);
    });
    
    return Object.values(quarterlyData).map(q => {
      const revenueStats = calculatePercentiles(q.revenue);
      const customerStats = calculatePercentiles(q.customers);
      
      return {
        quarter: `Q${((q.quarter - 1) % 4) + 1} Y${q.year}`,
        quarterNum: q.quarter,
        customers: q.customers.reduce((a, b) => a + b, 0) / q.customers.length,
        revenue: q.revenue.reduce((a, b) => a + b, 0) / q.revenue.length,
        ebitda: q.ebitda.reduce((a, b) => a + b, 0) / q.ebitda.length,
        npv: q.npv.reduce((a, b) => a + b, 0) / q.npv.length,
        investorDist: q.investorDist.reduce((a, b) => a + b, 0) / q.investorDist.length,
        ltvCacRatio: q.ltvCacRatio.reduce((a, b) => a + b, 0) / q.ltvCacRatio.length,
        paybackMonths: q.paybackMonths.reduce((a, b) => a + b, 0) / q.paybackMonths.length,
        churnRate: q.churnRate.reduce((a, b) => a + b, 0) / q.churnRate.length,
        customersP10: customerStats.p10,
        customersP90: customerStats.p90,
        revenueP10: revenueStats.p10,
        revenueP90: revenueStats.p90
      };
    }).slice(0, 20);
  }, [customerParams]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatNumber = (value) => {
    return new Intl.NumberFormat('en-US').format(Math.round(value));
  };

  const calculateSummaryMetrics = (data, isCustomerModel = false) => {
    const totalRevenue = data.reduce((sum, q) => sum + q.revenue, 0);
    const totalEbitda = data.reduce((sum, q) => sum + q.ebitda, 0);
    const totalNpv = data.reduce((sum, q) => sum + q.npv, 0);
    const totalCashDist = isCustomerModel 
      ? data.reduce((sum, q) => sum + q.investorDist, 0)
      : data.reduce((sum, q) => sum + q.cashDist, 0);
    
    const finalData = data[data.length - 1];
    const avgLtvCac = isCustomerModel ? data.reduce((sum, q) => sum + q.ltvCacRatio, 0) / data.length : null;
    const avgPayback = isCustomerModel ? data.reduce((sum, q) => sum + q.paybackMonths, 0) / data.length : null;
    
    return {
      totalRevenue,
      totalEbitda,
      totalNpv,
      totalCashDist,
      finalCustomers: isCustomerModel ? finalData?.customers : null,
      avgLtvCac,
      avgPayback,
      finalChurnRate: isCustomerModel ? finalData?.churnRate : null
    };
  };

  // Risk Assessment
  const getRiskAssessment = (data, isCustomerModel = false) => {
    const metrics = calculateSummaryMetrics(data, isCustomerModel);
    const risks = [];
    
    if (metrics.totalEbitda < 0) {
      risks.push({ level: 'high', message: 'Negative total EBITDA over projection period' });
    }
    
    if (isCustomerModel) {
      if (metrics.avgLtvCac < 3) {
        risks.push({ level: 'high', message: 'LTV:CAC ratio below 3x (unsustainable unit economics)' });
      }
      if (metrics.avgPayback > 24) {
        risks.push({ level: 'medium', message: 'Payback period exceeds 24 months' });
      }
      if (metrics.finalChurnRate > 10) {
        risks.push({ level: 'high', message: 'High churn rate indicates customer satisfaction issues' });
      }
    }
    
    if (metrics.totalNpv < 0) {
      risks.push({ level: 'high', message: 'Negative NPV suggests poor investment returns' });
    }
    
    return risks;
  };

  const TabButton = ({ id, label, icon: Icon }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`flex items-center px-4 py-2 rounded-lg font-medium transition-colors ${
        activeTab === id 
          ? 'bg-blue-600 text-white' 
          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
      }`}
    >
      <Icon className="w-4 h-4 mr-2" />
      {label}
    </button>
  );

  const InputField = ({ label, value, onChange, type = "number", step, min, max, tooltip }) => (
    <div className="mb-4">
      <label className="block text-sm font-medium text-gray-700 mb-1" title={tooltip}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value)}
        step={step}
        min={min}
        max={max}
        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  );

  const RiskAlert = ({ risks }) => {
    if (risks.length === 0) return null;
    
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
        <div className="flex items-center mb-2">
          <AlertTriangle className="w-5 h-5 text-yellow-600 mr-2" />
          <h3 className="text-sm font-semibold text-yellow-800">Risk Assessment</h3>
        </div>
        <div className="space-y-1">
          {risks.map((risk, idx) => (
            <p key={idx} className={`text-sm ${
              risk.level === 'high' ? 'text-red-700' : 'text-yellow-700'
            }`}>
              • {risk.message}
            </p>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-gray-50 min-h-screen">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Advanced Revenue Projection Models</h1>
        <p className="text-gray-600">Monte Carlo simulations with correlation modeling and risk assessment</p>
        
        <div className="mt-4 flex items-center space-x-4">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={showConfidenceInterval}
              onChange={(e) => setShowConfidenceInterval(e.target.checked)}
              className="mr-2"
            />
            <span className="text-sm text-gray-700">Show Confidence Intervals (P10-P90)</span>
          </label>
        </div>
      </div>

      <div className="mb-6 flex space-x-4">
        <TabButton id="simple" label="Growth-Based Model" icon={TrendingUp} />
        <TabButton id="customer" label="Customer-Based Model" icon={Users} />
      </div>

      {activeTab === 'simple' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1 bg-white rounded-lg shadow-md p-6 max-h-screen overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4 flex items-center">
              <Settings className="w-5 h-5 mr-2" />
              Parameters
            </h3>
            
            <div className="space-y-2">
              <h4 className="font-medium text-gray-800 border-b pb-1">Basic Settings</h4>
              <InputField
                label="Projection Years"
                value={simpleParams.years}
                onChange={(val) => handleParamChange("simple", "years", val)}
                min="1" max="10"
              />
              <InputField
                label="Initial Quarterly Revenue ($)"
                value={simpleParams.initialRevenue}
                onChange={(val) => handleParamChange("simple", "initialRevenue", val)}
                step="10000"
              />
              <InputField
                label="Simulations"
                value={simpleParams.simulations}
                onChange={(val) => handleParamChange("simple", "simulations", Math.min(5000, val))}
                min="100" max="5000"
                tooltip="Higher simulations = more accurate results but slower computation"
              />
            </div>

            <div className="space-y-2 mt-4">
              <h4 className="font-medium text-gray-800 border-b pb-1">Growth Parameters</h4>
              <InputField
                label="Growth Rate (Mean)"
                value={simpleParams.growthMean}
                onChange={(val) => handleParamChange("simple", "growthMean", val)}
                step="0.01" min="-0.2" max="0.5"
                tooltip="Average quarterly growth rate"
              />
              <InputField
                label="Growth Rate (Std Dev)"
                value={simpleParams.growthStd}
                onChange={(val) => handleParamChange("simple", "growthStd", val)}
                step="0.01" min="0" max="0.2"
                tooltip="Volatility in growth rate"
              />
              <InputField
                label="Market Saturation ($)"
                value={simpleParams.marketSaturation}
                onChange={(val) => handleParamChange("simple", "marketSaturation", val)}
                step="1000000"
                tooltip="Maximum addressable market size"
              />
            </div>

            <div className="space-y-2 mt-4">
              <h4 className="font-medium text-gray-800 border-b pb-1">Financial Parameters</h4>
              <InputField
                label="Gross Margin (Mean)"
                value={simpleParams.grossMarginMean}
                onChange={(val) => handleParamChange("simple", "grossMarginMean", val)}
                step="0.01" min="0" max="1"
              />
              <InputField
                label="Gross Margin (Std Dev)"
                value={simpleParams.grossMarginStd}
                onChange={(val) => handleParamChange("simple", "grossMarginStd", val)}
                step="0.01" min="0" max="0.2"
              />
              <InputField
                label="OpEx Mean ($)"
                value={simpleParams.opexMean}
                onChange={(val) => handleParamChange("simple", "opexMean", val)}
                step="1000"
              />
              <InputField
                label="OpEx Std Dev ($)"
                value={simpleParams.opexStd}
                onChange={(val) => handleParamChange("simple", "opexStd", val)}
                step="1000"
              />
            </div>

            <div className="space-y-2 mt-4">
              <h4 className="font-medium text-gray-800 border-b pb-1">Advanced Settings</h4>
              <InputField
                label="Discount Rate (Annual)"
                value={simpleParams.discountRate}
                onChange={(val) => handleParamChange("simple", "discountRate", val)}
                step="0.01" min="0" max="0.5"
              />
              <InputField
                label="Seasonality Amplitude"
                value={simpleParams.seasonalityAmplitude}
                onChange={(val) => handleParamChange("simple", "seasonalityAmplitude", val)}
                step="0.01" min="0" max="0.5"
                tooltip="Seasonal variation (0 = none, 0.2 = 20% variation)"
              />
              <InputField
                label="Variable Correlation"
                value={simpleParams.correlationStrength}
                onChange={(val) => handleParamChange("simple", "correlationStrength", val)}
                step="0.1" min="0" max="0.9"
                tooltip="Correlation between growth and margins"
              />
              <InputField
                label="Distribution Rate"
                value={simpleParams.distributionRate}
                onChange={(val) => handleParamChange("simple", "distributionRate", val)}
                step="0.01" min="0" max="1"
              />
            </div>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <RiskAlert risks={getRiskAssessment(simpleProjectionData, false)} />
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {(() => {
                const metrics = calculateSummaryMetrics(simpleProjectionData);
                return (
                  <>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Total Revenue ({simpleParams.years}Y)</p>
                          <p className="text-2xl font-bold text-gray-900">{formatCurrency(metrics.totalRevenue)}</p>
                        </div>
                        <DollarSign className="h-8 w-8 text-green-600" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Total EBITDA</p>
                          <p className="text-2xl font-bold text-gray-900">{formatCurrency(metrics.totalEbitda)}</p>
                        </div>
                        <BarChart3 className="h-8 w-8 text-blue-600" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Total NPV</p>
                          <p className="text-2xl font-bold text-gray-900">{formatCurrency(metrics.totalNpv)}</p>
                        </div>
                        <Calculator className="h-8 w-8 text-purple-600" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Cash Distributions</p>
                          <p className="text-2xl font-bold text-gray-900">{formatCurrency(metrics.totalCashDist)}</p>
                        </div>
                        <TrendingUp className="h-8 w-8 text-orange-600" />
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold mb-4">Revenue & EBITDA Projection with Confidence Intervals</h3>
              <ResponsiveContainer width="100%" height={400}>
                <ComposedChart data={simpleProjectionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="quarter" />
                  <YAxis tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`} />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Legend />
                  
                  {showConfidenceInterval && (
                    <>
                      <Area type="monotone" dataKey="revenueP90" stackId="1" stroke="none" fill="#3b82f6" fillOpacity={0.1} />
                      <Area type="monotone" dataKey="revenueP10" stackId="1" stroke="none" fill="#ffffff" />
                    </>
                  )}
                  
                  <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={3} name="Revenue (Mean)" />
                  <Line type="monotone" dataKey="ebitda" stroke="#16a34a" strokeWidth={3} name="EBITDA (Mean)" />
                  
                  {showConfidenceInterval && (
                    <>
                      <Line type="monotone" dataKey="revenueP10" stroke="#93c5fd" strokeWidth={1} strokeDasharray="5 5" name="Revenue P10" />
                      <Line type="monotone" dataKey="revenueP90" stroke="#93c5fd" strokeWidth={1} strokeDasharray="5 5" name="Revenue P90" />
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold mb-4">Market Saturation Effect</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={simpleProjectionData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="quarter" />
                    <YAxis tickFormatter={(value) => `${(value * 100).toFixed(0)}%`} />
                    <Tooltip formatter={(value) => `${(value * 100).toFixed(1)}%`} />
                    <Line type="monotone" dataKey="saturationFactor" stroke="#f59e0b" strokeWidth={2} name="Market Capacity" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold mb-4">Cumulative Growth Multiple</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={simpleProjectionData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="quarter" />
                    <YAxis tickFormatter={(value) => `${value.toFixed(1)}x`} />
                    <Tooltip formatter={(value) => `${value.toFixed(2)}x`} />
                    <Line type="monotone" dataKey="cumulativeGrowth" stroke="#8b5cf6" strokeWidth={2} name="Growth Multiple" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold mb-4">NPV & Cash Distributions</h3>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={simpleProjectionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="quarter" />
                  <YAxis tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`} />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Legend />
                  <Area type="monotone" dataKey="npv" stackId="1" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.6} name="NPV" />
                  <Area type="monotone" dataKey="cashDist" stackId="2" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.6} name="Cash Distributions" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'customer' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1 bg-white rounded-lg shadow-md p-6 max-h-screen overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4 flex items-center">
              <Settings className="w-5 h-5 mr-2" />
              Parameters
            </h3>
            
            <div className="space-y-2">
              <h4 className="font-medium text-gray-800 border-b pb-1">Customer Metrics</h4>
              <InputField
                label="Starting Customers"
                value={customerParams.startingCustomers}
                onChange={(val) => setCustomerParams(prev => ({...prev, startingCustomers: val}))}
                min="0"
              />
              <InputField
                label="Monthly New Customers"
                value={customerParams.monthlyNewCustomers}
                onChange={(val) => setCustomerParams(prev => ({...prev, monthlyNewCustomers: val}))}
                min="0"
                tooltip="Base rate of customer acquisition"
              />
              <InputField
                label="Base Churn Rate (Monthly)"
                value={customerParams.churnRateBase}
                onChange={(val) => setCustomerParams(prev => ({...prev, churnRateBase: val}))}
                step="0.001" min="0" max="0.5"
                tooltip="Baseline monthly churn rate"
              />
              <InputField
                label="Churn-Growth Sensitivity"
                value={customerParams.churnRateGrowthSensitivity}
                onChange={(val) => setCustomerParams(prev => ({...prev, churnRateGrowthSensitivity: val}))}
                step="0.01" min="0" max="1"
                tooltip="How much churn increases with rapid growth"
              />
              <InputField
                label="Market Saturation (Customers)"
                value={customerParams.marketSaturation}
                onChange={(val) => setCustomerParams(prev => ({...prev, marketSaturation: val}))}
                step="100"
                tooltip="Total addressable market in customers"
              />
            </div>

            <div className="space-y-2 mt-4">
              <h4 className="font-medium text-gray-800 border-b pb-1">Pricing & Costs</h4>
              <InputField
                label="Price per Customer ($)"
                value={customerParams.pricePerCustomer}
                onChange={(val) => setCustomerParams(prev => ({...prev, pricePerCustomer: val}))}
                step="1"
              />
              <InputField
                label="Price Elasticity"
                value={customerParams.priceElasticity}
                onChange={(val) => setCustomerParams(prev => ({...prev, priceElasticity: val}))}
                step="0.01" min="0" max="0.5"
                tooltip="Price reduction due to scale (0 = no change)"
              />
              <InputField
                label="Customer Acquisition Cost ($)"
                value={customerParams.cac}
                onChange={(val) => setCustomerParams(prev => ({...prev, cac: val}))}
                step="1"
              />
              <InputField
                label="Monthly OpEx ($)"
                value={customerParams.opex}
                onChange={(val) => setCustomerParams(prev => ({...prev, opex: val}))}
                step="1000"
              />
              <InputField
                label="Gross Margin"
                value={customerParams.grossMargin}
                onChange={(val) => setCustomerParams(prev => ({...prev, grossMargin: val}))}
                step="0.01" min="0" max="1"
              />
            </div>

            <div className="space-y-2 mt-4">
              <h4 className="font-medium text-gray-800 border-b pb-1">Financial Settings</h4>
              <InputField
                label="Starting Cash ($)"
                value={customerParams.startingCash}
                onChange={(val) => setCustomerParams(prev => ({...prev, startingCash: val}))}
                step="10000"
              />
              <InputField
                label="Discount Rate (Annual)"
                value={customerParams.discountRate}
                onChange={(val) => setCustomerParams(prev => ({...prev, discountRate: val}))}
                step="0.01" min="0" max="0.5"
              />
              <InputField
                label="Investor Equity Share"
                value={customerParams.investorEquityShare}
                onChange={(val) => setCustomerParams(prev => ({...prev, investorEquityShare: val}))}
                step="0.01" min="0" max="1"
              />
              <InputField
                label="Simulations"
                value={customerParams.simulations}
                onChange={(val) => setCustomerParams(prev => ({...prev, simulations: Math.min(5000, val)}))}
                min="100" max="5000"
              />
            </div>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <RiskAlert risks={getRiskAssessment(customerProjectionData, true)} />
            
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {(() => {
                const metrics = calculateSummaryMetrics(customerProjectionData, true);
                return (
                  <>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                          <p className="text-2xl font-bold text-gray-900">{formatCurrency(metrics.totalRevenue)}</p>
                        </div>
                        <DollarSign className="h-8 w-8 text-green-600" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Final Customers</p>
                          <p className="text-2xl font-bold text-gray-900">{formatNumber(metrics.finalCustomers)}</p>
                        </div>
                        <Users className="h-8 w-8 text-blue-600" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Avg LTV:CAC</p>
                          <p className={`text-2xl font-bold ${metrics.avgLtvCac >= 3 ? 'text-green-600' : 'text-red-600'}`}>
                            {metrics.avgLtvCac?.toFixed(1)}x
                          </p>
                        </div>
                        <Target className="h-8 w-8 text-purple-600" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Avg Payback</p>
                          <p className={`text-2xl font-bold ${metrics.avgPayback <= 12 ? 'text-green-600' : metrics.avgPayback <= 24 ? 'text-yellow-600' : 'text-red-600'}`}>
                            {metrics.avgPayback?.toFixed(1)}m
                          </p>
                        </div>
                        <Calculator className="h-8 w-8 text-orange-600" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg shadow-md p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Final Churn</p>
                          <p className={`text-2xl font-bold ${metrics.finalChurnRate <= 5 ? 'text-green-600' : metrics.finalChurnRate <= 10 ? 'text-yellow-600' : 'text-red-600'}`}>
                            {metrics.finalChurnRate?.toFixed(1)}%
                          </p>
                        </div>
                        <AlertTriangle className="h-8 w-8 text-red-600" />
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold mb-4">Customer Growth & Revenue with Confidence Intervals</h3>
              <ResponsiveContainer width="100%" height={400}>
                <ComposedChart data={customerProjectionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="quarter" />
                  <YAxis yAxisId="left" tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`} />
                  <YAxis yAxisId="right" orientation="right" tickFormatter={(value) => formatNumber(value)} />
                  <Tooltip 
                    formatter={(value, name) => [
                      name.includes('customers') || name.includes('Customer') ? formatNumber(value) : formatCurrency(value), 
                      name
                    ]} 
                  />
                  <Legend />
                  
                  {showConfidenceInterval && (
                    <>
                      <Area yAxisId="right" type="monotone" dataKey="customersP90" stackId="1" stroke="none" fill="#f59e0b" fillOpacity={0.1} />
                      <Area yAxisId="right" type="monotone" dataKey="customersP10" stackId="1" stroke="none" fill="#ffffff" />
                    </>
                  )}
                  
                  <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={3} name="Revenue" />
                  <Line yAxisId="right" type="monotone" dataKey="customers" stroke="#f59e0b" strokeWidth={3} name="Customers" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold mb-4">SaaS Unit Economics</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={customerProjectionData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="quarter" />
                    <YAxis />
                    <Tooltip formatter={(value, name) => [
                      name === 'ltvCacRatio' ? `${value.toFixed(2)}x` : `${value.toFixed(1)} months`,
                      name === 'ltvCacRatio' ? 'LTV:CAC Ratio' : 'Payback Months'
                    ]} />
                    <Legend />
                    <Line type="monotone" dataKey="ltvCacRatio" stroke="#16a34a" strokeWidth={2} name="LTV:CAC Ratio" />
                    <Line type="monotone" dataKey="paybackMonths" stroke="#dc2626" strokeWidth={2} name="Payback Months" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold mb-4">Churn Rate Evolution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={customerProjectionData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="quarter" />
                    <YAxis tickFormatter={(value) => `${value.toFixed(1)}%`} />
                    <Tooltip formatter={(value) => `${value.toFixed(2)}%`} />
                    <Line type="monotone" dataKey="churnRate" stroke="#ef4444" strokeWidth={2} name="Monthly Churn %" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold mb-4">EBITDA & Investor Distributions</h3>
              <ResponsiveContainer width="100%" height={400}>
                <ComposedChart data={customerProjectionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="quarter" />
                  <YAxis tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`} />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Legend />
                  <Bar dataKey="ebitda" fill="#16a34a" name="EBITDA" />
                  <Bar dataKey="investorDist" fill="#dc2626" name="Investor Distributions" />
                  <Line type="monotone" dataKey="npv" stroke="#8b5cf6" strokeWidth={2} name="NPV" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RevenueProjectionApp;

