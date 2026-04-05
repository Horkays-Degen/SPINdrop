import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { nanoid } from 'nanoid';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, loginWithGoogle } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { Plus, Timer, Users, Trophy, ChevronRight, LogIn, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Home() {
  const [user, loading] = useAuthState(auth);
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    duration: 5,
    numWinners: 1,
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please sign in to create a giveaway');
      return;
    }

    const roomId = nanoid(10);
    const expiresAt = new Date(Date.now() + formData.duration * 60000);

    try {
      await setDoc(doc(db, 'rooms', roomId), {
        title: formData.title || 'Untitled Giveaway',
        hostEmail: user.email,
        hostUid: user.uid,
        duration: formData.duration,
        numWinners: formData.numWinners,
        status: 'open',
        createdAt: serverTimestamp(),
        expiresAt: expiresAt,
        winners: [],
      });

      toast.success('Giveaway room created!');
      navigate(`/host/${roomId}`);
    } catch (error) {
      console.error('Error creating room:', error);
      toast.error('Failed to create room');
    }
  };

  const handleCreateDemo = async () => {
    if (!user) {
      toast.error('Please sign in to create a demo');
      return;
    }

    const roomId = nanoid(10);
    const expiresAt = new Date(Date.now() + 5 * 60000);

    try {
      await setDoc(doc(db, 'rooms', roomId), {
        title: '🚀 SpinDrop Demo Giveaway',
        hostEmail: user.email,
        hostUid: user.uid,
        duration: 5,
        numWinners: 3,
        status: 'closed', // Start closed for demo
        createdAt: serverTimestamp(),
        expiresAt: expiresAt,
        winners: [],
      });

      const demoParticipants = [
        '@elonmusk', '@vitalikbuterin', '@jack', '@cz_binance', '@saylor',
        '@naval', '@balajis', '@pomp', '@cobie', '@loomdart'
      ];

      for (const username of demoParticipants) {
        await setDoc(doc(db, 'rooms', roomId, 'participants', nanoid()), {
          username,
          timestamp: serverTimestamp(),
        });
      }

      toast.success('Demo room created with 10 participants!');
      navigate(`/host/${roomId}`);
    } catch (error) {
      console.error('Error creating demo:', error);
      toast.error('Failed to create demo');
    }
  };

  const handleLogin = async () => {
    try {
      await loginWithGoogle();
      toast.success('Signed in successfully!');
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.code === 'auth/popup-blocked') {
        toast.error('Sign-in popup was blocked by your browser. Please allow popups for this site.');
      } else if (error.code === 'auth/cancelled-popup-request') {
        // Ignore user cancellation
      } else {
        toast.error('Failed to sign in with Google. Please try again.');
      }
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-16">
        <motion.h1 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-6xl md:text-8xl font-bold tracking-tighter mb-6 bg-gradient-to-b from-white to-zinc-500 bg-clip-text text-transparent"
        >
          SPINDROP
        </motion.h1>
        <p className="text-zinc-400 text-lg md:text-xl max-w-2xl mx-auto">
          The fastest way to run fair giveaways on X. Create a room, collect handles, and spin the wheel live.
        </p>
        <div className="mt-8 flex justify-center gap-4">
          {!user ? (
            <button
              onClick={handleLogin}
              className="group relative px-8 py-4 bg-white text-zinc-950 font-bold rounded-2xl flex items-center gap-3 hover:scale-105 transition-transform shadow-xl shadow-white/10"
            >
              <LogIn className="w-5 h-5" />
              Sign in with Google to Start
              <div className="absolute inset-0 bg-emerald-400/20 blur-xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          ) : (
            <button
              onClick={handleCreateDemo}
              className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-xl flex items-center gap-2 transition-all"
            >
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Try Demo Mode
            </button>
          )}
        </div>
      </div>

      {user && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-zinc-900/50 border border-white/5 rounded-3xl p-8 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <img src={user.photoURL || ''} alt="" className="w-12 h-12 rounded-full border border-white/10" />
              <div>
                <h2 className="font-bold text-lg">Welcome, {user.displayName}</h2>
                <p className="text-zinc-500 text-sm">{user.email}</p>
              </div>
            </div>
            <button 
              onClick={() => auth.signOut()}
              className="text-xs text-zinc-500 hover:text-white transition-colors uppercase tracking-widest font-mono"
            >
              Sign Out
            </button>
          </div>

          <form onSubmit={handleCreate} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-widest text-zinc-500 ml-1">Giveaway Title</label>
              <input
                required
                type="text"
                placeholder="e.g. $1000 Crypto Giveaway 🚀"
                className="w-full bg-zinc-950 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all text-lg"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-mono uppercase tracking-widest text-zinc-500 ml-1 flex items-center gap-2">
                  <Timer className="w-3 h-3" /> Duration (Minutes)
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  max="60"
                  className="w-full bg-zinc-950 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all"
                  value={formData.duration}
                  onChange={e => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-mono uppercase tracking-widest text-zinc-500 ml-1 flex items-center gap-2">
                  <Trophy className="w-3 h-3" /> Number of Winners
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  max="100"
                  className="w-full bg-zinc-950 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all"
                  value={formData.numWinners}
                  onChange={e => setFormData({ ...formData, numWinners: parseInt(e.target.value) })}
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-5 bg-emerald-500 text-zinc-950 font-black text-xl rounded-2xl flex items-center justify-center gap-3 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20"
            >
              <Plus className="w-6 h-6" />
              CREATE GIVEAWAY
              <ChevronRight className="w-6 h-6" />
            </button>
          </form>
        </motion.div>
      )}

      {/* Stats / Features */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20">
        {[
          { icon: Sparkles, title: "Real-time Sync", desc: "Entries appear instantly as users join your room." },
          { icon: Users, title: "Anti-Bot", desc: "Duplicate detection and manual review tools for hosts." },
          { icon: Trophy, title: "Fair Spin", desc: "Provably fair randomized selection with animated wheel." }
        ].map((feature, i) => (
          <div key={i} className="p-6 bg-zinc-900/30 border border-white/5 rounded-2xl">
            <feature.icon className="w-8 h-8 text-emerald-500 mb-4" />
            <h3 className="font-bold mb-2">{feature.title}</h3>
            <p className="text-zinc-500 text-sm leading-relaxed">{feature.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
