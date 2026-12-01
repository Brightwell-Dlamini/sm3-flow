import React, { useState, useEffect } from 'react';
import { RefreshCw, Lock, ShieldCheck, ArrowRight } from 'lucide-react';

interface PuzzleCaptchaProps {
  onSuccess: () => void;
}

export default function PuzzleCaptcha({ onSuccess }: PuzzleCaptchaProps) {
    const [verified, setVerified] = useState(false);
    const [sliderVal, setSliderVal] = useState(0);
    const [targetX, setTargetX] = useState(150);
    const [targetY, setTargetY] = useState(50);
    const [imageSrc, setImageSrc] = useState('');
    
    const C_WIDTH = 280;
    const C_HEIGHT = 150;
    const P_SIZE = 50;

    const generate = () => {
        const images = [
            'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=400&q=80',
            'https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?w=400&q=80',
            'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&q=80',
            'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=400&q=80'
        ];
        setImageSrc(images[Math.floor(Math.random() * images.length)]);
        setTargetX(Math.floor(Math.random() * 100) + 120); // between 120 and 220
        setTargetY(Math.floor(Math.random() * 60) + 20); // between 20 and 80
        setSliderVal(0);
        setVerified(false);
    };

    useEffect(() => {
        generate();
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (verified) return;
        setSliderVal(parseInt(e.target.value));
    };

    const handleRelease = () => {
        if (verified) return;
        if (Math.abs(sliderVal - targetX) < 8) {
            setSliderVal(targetX);
            setVerified(true);
            onSuccess();
        } else {
            setSliderVal(0);
        }
    };

    if (verified) {
        return (
            <div className="flex items-center justify-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl my-4">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                <span className="text-emerald-400 font-bold text-sm">Security check passed</span>
            </div>
        );
    }

    return (
        <div className="p-4 bg-slate-900/50 border border-slate-800/60 rounded-xl space-y-4 my-4">
            <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-bold text-slate-400 flex items-center gap-1"><ShieldCheck className="w-4 h-4 text-indigo-400"/> Security Verification</span>
                <button type="button" onClick={generate} className="text-slate-500 hover:text-slate-300 transition-colors" title="Refresh Puzzle">
                    <RefreshCw className="w-4 h-4" />
                </button>
            </div>
            
            <div className="relative overflow-hidden rounded-xl bg-slate-800 border border-slate-700 mx-auto" style={{ width: C_WIDTH, height: C_HEIGHT }}>
                {imageSrc && <img src={imageSrc} className="w-full h-full object-cover select-none pointer-events-none" alt="captcha background" />}
                
                {/* Hole */}
                <div 
                    className="absolute bg-black/60 shadow-[inset_0_0_10px_rgba(0,0,0,0.8)] backdrop-blur-sm pointer-events-none rounded-full"
                    style={{ 
                        width: P_SIZE, height: P_SIZE, 
                        left: targetX, top: targetY
                    }}
                />
                
                {/* Draggable Piece */}
                <div 
                    className="absolute z-10 pointer-events-none rounded-full overflow-hidden shadow-[0_0_10px_rgba(0,0,0,0.5)] border-2 border-white"
                    style={{ 
                        width: P_SIZE, height: P_SIZE, 
                        left: sliderVal, top: targetY,
                        transition: sliderVal === 0 ? 'left 0.3s cubic-bezier(0.4, 0, 0.2, 1)' : 'none'
                    }}
                >
                     {imageSrc && <img src={imageSrc} className="absolute object-cover max-w-none pointer-events-none" style={{
                         width: C_WIDTH, height: C_HEIGHT,
                         left: -sliderVal, top: -targetY, // Match the piece's position in the image
                         transition: sliderVal === 0 ? 'left 0.3s cubic-bezier(0.4, 0, 0.2, 1)' : 'none'
                     }} alt="piece" />}
                     {/* Overlay for visibility */}
                     <div className="absolute inset-0 bg-white/10 mix-blend-overlay pointer-events-none rounded-full"></div>
                </div>
            </div>

            <div className="relative flex items-center h-12 bg-slate-950 rounded-xl border border-slate-700/50 px-2 mt-4 select-none">
                 <div className="absolute left-0 top-0 bottom-0 bg-indigo-500/20 rounded-xl pointer-events-none" style={{ width: `${(sliderVal / (C_WIDTH - P_SIZE)) * 100}%` }}></div>
                 
                 <input 
                    type="range" 
                    min="0" 
                    max={C_WIDTH - P_SIZE} 
                    value={sliderVal} 
                    onChange={handleChange} 
                    onMouseUp={handleRelease}
                    onTouchEnd={handleRelease}
                    className="absolute w-full h-full opacity-0 cursor-grab active:cursor-grabbing z-20 left-0"
                 />
                 
                 <div className="pointer-events-none text-[11px] text-slate-500 font-bold uppercase tracking-widest w-full text-center z-10">Slide to complete puzzle</div>
                 
                 {/* Thumb indicator */}
                 <div className="absolute left-1 top-1 bottom-1 w-10 bg-indigo-500 hover:bg-indigo-400 rounded-lg flex items-center justify-center shadow-lg pointer-events-none z-10"
                      style={{ 
                          transform: `translateX(${sliderVal}px)`,
                          transition: sliderVal === 0 ? 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)' : 'none'
                      }}>
                     <ArrowRight className="w-4 h-4 text-white" />
                 </div>
            </div>
        </div>
    );
}
