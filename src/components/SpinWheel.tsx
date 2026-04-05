import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimation } from 'motion/react';

interface SpinWheelProps {
  participants: any[];
  isSpinning: boolean;
  onComplete: (winner: string) => void;
  winners: string[];
}

export default function SpinWheel({ participants, isSpinning, onComplete, winners }: SpinWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rotation, setRotation] = useState(0);
  const controls = useAnimation();
  const spinAudio = useRef<HTMLAudioElement | null>(null);
  const winAudio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    spinAudio.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3');
    winAudio.current = new Audio('https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3');
    
    if (spinAudio.current) spinAudio.current.loop = true;
    
    return () => {
      if (spinAudio.current) {
        spinAudio.current.pause();
        spinAudio.current = null;
      }
      if (winAudio.current) {
        winAudio.current.pause();
        winAudio.current = null;
      }
    };
  }, []);
  
  // Filter out already won participants for the spin
  const eligibleParticipants = participants.filter(p => !winners.includes(p.username));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const radius = Math.min(centerX, centerY) - 10;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (eligibleParticipants.length === 0) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.fillStyle = '#18181b';
        ctx.fill();
        ctx.strokeStyle = '#27272a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#52525b';
        ctx.font = '14px Inter';
        ctx.textAlign = 'center';
        ctx.fillText('No participants', centerX, centerY);
        return;
      }

      const sliceAngle = (2 * Math.PI) / eligibleParticipants.length;

      eligibleParticipants.forEach((p, i) => {
        const startAngle = i * sliceAngle;
        const endAngle = (i + 1) * sliceAngle;

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, startAngle, endAngle);
        ctx.closePath();

        // Alternating colors
        ctx.fillStyle = i % 2 === 0 ? '#10b981' : '#059669';
        ctx.fill();
        ctx.strokeStyle = '#064e3b';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Text
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(startAngle + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#022c22';
        ctx.font = 'bold 12px Inter';
        const text = p.username.length > 15 ? p.username.substring(0, 12) + '...' : p.username;
        ctx.fillText(text, radius - 20, 5);
        ctx.restore();
      });

      // Center circle
      ctx.beginPath();
      ctx.arc(centerX, centerY, 20, 0, 2 * Math.PI);
      ctx.fillStyle = '#18181b';
      ctx.fill();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.stroke();
    };

    draw();
  }, [eligibleParticipants]);

  useEffect(() => {
    if (isSpinning && eligibleParticipants.length > 0) {
      const spinCount = 5 + Math.random() * 5; // 5-10 full rotations
      const extraRotation = Math.random() * 360;
      const totalRotation = rotation + spinCount * 360 + extraRotation;
      
      if (spinAudio.current) {
        spinAudio.current.currentTime = 0;
        spinAudio.current.play().catch(e => console.log('Audio play blocked:', e));
      }

      controls.start({
        rotate: totalRotation,
        transition: {
          duration: 4,
          ease: [0.15, 0, 0.15, 1], // Custom cubic-bezier for smooth stop
        }
      }).then(() => {
        if (spinAudio.current) {
          spinAudio.current.pause();
        }
        if (winAudio.current) {
          winAudio.current.currentTime = 0;
          winAudio.current.play().catch(e => console.log('Audio play blocked:', e));
        }

        setRotation(totalRotation % 360);
        
        // Calculate winner based on final rotation
        // The pointer is at the top (270 degrees or -90 degrees)
        const finalRotation = (totalRotation % 360);
        const sliceAngle = 360 / eligibleParticipants.length;
        
        // Adjust for canvas coordinate system (0 is at 3 o'clock)
        // We want to find what's at 12 o'clock (270 degrees)
        // (360 - rotation + 270) % 360
        const pointerAngle = (360 - finalRotation + 270) % 360;
        const winnerIndex = Math.floor(pointerAngle / sliceAngle) % eligibleParticipants.length;
        
        onComplete(eligibleParticipants[winnerIndex].username);
      });
    }
  }, [isSpinning]);

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {/* Pointer */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-2 z-20">
        <div className="w-6 h-8 bg-white rounded-b-full shadow-xl flex items-center justify-center">
          <div className="w-2 h-4 bg-emerald-500 rounded-full" />
        </div>
      </div>
      
      <motion.canvas
        ref={canvasRef}
        width={400}
        height={400}
        animate={controls}
        className="w-full h-full max-w-[400px] max-h-[400px] rounded-full shadow-2xl shadow-emerald-500/10"
      />
    </div>
  );
}
