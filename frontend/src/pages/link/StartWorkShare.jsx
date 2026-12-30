import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader, CheckCircle, MapPin, Shield, AlertTriangle, Clock, LogOut, Zap } from 'lucide-react';
import { fraudAPI } from '../../api/fraud';
import { dciAPI } from '../../api/dci';
import { workerAPI } from '../../api/workers';

export default function StartWorkShare() {
  const { shareToken } = useParams();
  const navigate = useNavigate();

  const [worker, setWorker] = useState(null);
  const [status, setStatus] = useState('verifying'); 
  const [error, setError] = useState(null);
  const [shiftSeconds, setShiftSeconds] = useState(0);
  const [dciScore, setDciScore] = useState(null);
  const pulseIntervalRef = useRef(null);
  const timerIntervalRef = useRef(null);

  useEffect(() => {
    const startShift = async () => {
      try {
        // Step 1: Verify token
        const verifyResponse = await fetch('/api/v1/share-tokens/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ share_token: shareToken }),
        });

        if (!verifyResponse.ok) throw new Error('Invalid link.');
        const tokenData = await verifyResponse.json();
        const workerData = await workerAPI.getById(tokenData.worker_id);
        setWorker(workerData);
        
        // Fetch initial DCI
        const dci = await dciAPI.getDCIByPincode(workerData.pin_codes?.[0] || '560001');
        setDciScore(dci.composite_score);

        setStatus('active');
        
        // Step 2: Set up Persistence Tracking
        if (!navigator.geolocation) throw new Error('GPS not supported.');

        const capturePulse = () => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              fraudAPI.logTelemetry({
                worker_id: tokenData.worker_id,
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                accuracy: pos.coords.accuracy,
                device_id: 'shift-dashboard-active'
              }).catch(console.error);
            },
            null, { enableHighAccuracy: true }
          );
        };

        // Initial high-frequency pulses for entropy baseline
        capturePulse();
        pulseIntervalRef.current = setInterval(capturePulse, 60000 * 5); // Every 5 minutes

        // Start Shift Timer
        timerIntervalRef.current = setInterval(() => {
          setShiftSeconds(prev => prev + 1);
        }, 1000);

      } catch (err) {
        setError(err.message);
        setStatus('error');
      }
    };

    startShift();

    return () => {
      if (pulseIntervalRef.current) clearInterval(pulseIntervalRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [shareToken]);

  const stopShift = () => {
    if (pulseIntervalRef.current) clearInterval(pulseIntervalRef.current);
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    setStatus('ended');
  };

  const formatTime = (totalSeconds) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#0A0F1E] text-white flex flex-col p-6 font-sans">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/40">
            <Shield className="text-white w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">GigKavach <span className="text-blue-500 text-sm font-medium">LIVE</span></h1>
        </div>
        {status === 'active' && (
          <div className="px-3 py-1 bg-green-500/10 border border-green-500/30 rounded-full flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-green-500 text-xs font-bold uppercase tracking-widest">Active</span>
          </div>
        )}
      </div>

      <div className="flex-1 max-w-lg mx-auto w-full">
        {status === 'verifying' && (
          <div className="mt-20 text-center">
            <Loader className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
            <p className="text-gray-400">Initializing secure shift session...</p>
          </div>
        )}

        {status === 'active' && (
          <div className="space-y-6">
            {/* Main Timer Card */}
            <div className="bg-gradient-to-br from-[#161B2E] to-[#0A0F1E] border border-white/10 rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent" />
              <p className="text-gray-400 text-sm font-medium uppercase tracking-widest mb-2">Shift Protection Duration</p>
              <h2 className="text-6xl font-mono font-bold tracking-tighter text-white mb-6">
                {formatTime(shiftSeconds)}
              </h2>
              <div className="flex justify-center gap-4">
                 <div className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-2xl border border-white/5">
                    <MapPin className="w-4 h-4 text-blue-400" />
                    <span className="text-sm font-medium text-gray-300">{worker?.pin_codes?.[0] || 'Koramangala'}</span>
                 </div>
                 <div className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-2xl border border-white/5">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-medium text-gray-300">DCI: {dciScore || '--'}</span>
                 </div>
              </div>
            </div>

            {/* Status Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[#161B2E] border border-white/10 rounded-2xl p-4 flex flex-col items-center text-center">
                <Shield className="w-8 h-8 text-blue-400 mb-2" />
                <span className="text-xs text-gray-500 uppercase font-bold">Signal Health</span>
                <span className="text-sm font-bold text-green-400">Excellent</span>
              </div>
              <div className="bg-[#161B2E] border border-white/10 rounded-2xl p-4 flex flex-col items-center text-center">
                <Clock className="w-8 h-8 text-purple-400 mb-2" />
                <span className="text-xs text-gray-500 uppercase font-bold">Next Pulse</span>
                <span className="text-sm font-bold text-gray-300">In 5m</span>
              </div>
            </div>

            <p className="text-center text-gray-500 text-xs px-8">
              ⚠️ Keep this page open in the background to maintain your income protection signals.
            </p>

            {/* Stop Button */}
            <button 
              onClick={stopShift}
              className="w-full py-5 bg-red-600/10 hover:bg-red-600/20 text-red-500 border border-red-500/30 font-bold rounded-2xl flex items-center justify-center gap-3 transition-all mt-8"
            >
              <LogOut className="w-5 h-5" />
              End Shift & Stop Tracking
            </button>
          </div>
        )}

        {status === 'ended' && (
          <div className="mt-10 bg-[#161B2E] border border-white/10 rounded-3xl p-8 text-center animate-in fade-in zoom-in duration-300">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-6" />
            <h2 className="text-3xl font-bold mb-2">Shift Completed</h2>
            <p className="text-gray-400 mb-8">Your tracking has stopped and your data has been synced for claim eligibility.</p>
            
            <div className="bg-white/5 rounded-2xl p-6 mb-8 text-left space-y-3">
               <div className="flex justify-between items-center">
                  <span className="text-gray-400">Total Duration</span>
                  <span className="font-bold text-white">{formatTime(shiftSeconds)}</span>
               </div>
               <div className="flex justify-between items-center">
                  <span className="text-gray-400">Protection Tier</span>
                  <span className="font-bold text-blue-400 uppercase tracking-widest text-sm">Platinum</span>
               </div>
            </div>

            <button 
              onClick={() => navigate('/')}
              className="w-full py-4 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-600/20"
            >
              Back to App
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="mt-20 text-center animate-in slide-in-from-bottom-5">
            <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-6" />
            <h2 className="text-2xl font-bold mb-2">Service Offline</h2>
            <p className="text-gray-400 mb-8">{error}</p>
            <button onClick={() => window.location.reload()} className="px-8 py-3 bg-white text-black font-bold rounded-xl">Retry</button>
          </div>
        )}
      </div>
    </div>
  );
}
