import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { doc, collection, onSnapshot, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { Share2, Users, Timer, Trash2, Play, Search, Trophy, X, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import confetti from 'canvas-confetti';
import SpinWheel from '../components/SpinWheel';

export default function Host() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [user] = useAuthState(auth);
  const [room, setRoom] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [isSpinning, setIsSpinning] = useState(false);
  const [winners, setWinners] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState<string>('');

  useEffect(() => {
    if (!roomId) return;

    const roomRef = doc(db, 'rooms', roomId);
    const unsubRoom = onSnapshot(roomRef, (doc) => {
      if (doc.exists()) {
        const data = { id: doc.id, ...doc.data() } as any;
        setRoom(data);
        if (data?.winners) setWinners(data.winners);
      } else {
        toast.error('Room not found');
        navigate('/');
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, `rooms/${roomId}`));

    const participantsRef = collection(db, 'rooms', roomId, 'participants');
    const q = query(participantsRef, orderBy('timestamp', 'desc'));
    const unsubParticipants = onSnapshot(q, (snapshot) => {
      setParticipants(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/participants`));

    return () => {
      unsubRoom();
      unsubParticipants();
    };
  }, [roomId, navigate]);

  useEffect(() => {
    if (!room?.expiresAt) return;

    const timer = setInterval(() => {
      const now = new Date();
      const expires = room.expiresAt.toDate();
      const diff = expires.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeLeft('CLOSED');
        clearInterval(timer);
      } else {
        const mins = Math.floor(diff / 60000);
        const secs = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`${mins}:${secs.toString().padStart(2, '0')}`);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [room]);

  const handleShare = () => {
    const baseUrl = import.meta.env.VITE_PUBLIC_URL || window.location.origin;
    const url = `${baseUrl}/room/${roomId}`;
    navigator.clipboard.writeText(url);
    toast.success('Link copied to clipboard!');
  };

  const handleDeleteParticipant = async (participantId: string) => {
    if (!roomId) return;
    try {
      await deleteDoc(doc(db, 'rooms', roomId, 'participants', participantId));
      toast.success('Participant removed');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `rooms/${roomId}/participants/${participantId}`);
    }
  };

  const handleCloseEntries = async () => {
    if (!roomId) return;
    try {
      await updateDoc(doc(db, 'rooms', roomId), { status: 'closed' });
      toast.success('Entries closed');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    }
  };

  const handleStartSpin = async () => {
    if (participants.length < room.numWinners) {
      toast.error(`Need at least ${room.numWinners} participants to spin!`);
      return;
    }
    setIsSpinning(true);
    try {
      await updateDoc(doc(db, 'rooms', roomId!), { status: 'spinning' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    }
  };

  const onSpinComplete = async (winner: string) => {
    const newWinners = [...winners, winner];
    setWinners(newWinners);
    
    try {
      // Update database with current winners list immediately so participants can see
      const isFinal = newWinners.length >= room.numWinners;
      await updateDoc(doc(db, 'rooms', roomId!), { 
        winners: newWinners,
        status: isFinal ? 'finished' : 'spinning'
      });

      if (isFinal) {
        setIsSpinning(false);
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#10b981', '#ffffff', '#3b82f6']
        });
      } else {
        // More winners to pick! 
        // We need to toggle isSpinning to trigger the next spin in the child component
        setIsSpinning(false);
        setTimeout(() => {
          setIsSpinning(true);
        }, 1500); // Short pause between spins
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
      setIsSpinning(false);
    }
  };

  if (!room) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  const filteredParticipants = participants.filter(p => 
    p.username.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Left Column: Admin Controls */}
      <div className="lg:col-span-2 space-y-8">
        <div className="bg-zinc-900/50 border border-white/5 rounded-3xl p-8 backdrop-blur-xl">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
            <div>
              <h1 className="text-3xl font-bold mb-2">{room.title}</h1>
              <div className="flex items-center gap-4 text-zinc-500 text-sm">
                <span className="flex items-center gap-1"><Users className="w-4 h-4" /> {participants.length}</span>
                <span className="flex items-center gap-1"><Timer className="w-4 h-4" /> {timeLeft}</span>
                <span className="flex items-center gap-1"><Trophy className="w-4 h-4" /> {room.numWinners} Winners</span>
              </div>
            </div>
            <div className="flex gap-3 w-full md:w-auto">
              <button 
                onClick={handleShare}
                className="flex-1 md:flex-none px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <Share2 className="w-4 h-4" /> Share
              </button>
              {room.status === 'open' && (
                <button 
                  onClick={handleCloseEntries}
                  className="flex-1 md:flex-none px-6 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  <X className="w-4 h-4" /> Close
                </button>
              )}
            </div>
          </div>

          {/* Search & List */}
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input 
                type="text"
                placeholder="Search usernames..."
                className="w-full bg-zinc-950 border border-white/10 rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <div className="max-h-[500px] overflow-y-auto pr-2 space-y-2 custom-scrollbar">
              <AnimatePresence initial={false}>
                {filteredParticipants.map((p) => (
                  <motion.div 
                    key={p.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex items-center justify-between p-4 bg-zinc-950/50 border border-white/5 rounded-xl group"
                  >
                    <span className="font-bold text-zinc-300">{p.username}</span>
                    <button 
                      onClick={() => handleDeleteParticipant(p.id)}
                      className="p-2 text-zinc-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
              {filteredParticipants.length === 0 && (
                <div className="text-center py-12 text-zinc-600 italic">
                  No participants found
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Spin Wheel */}
      <div className="space-y-8">
        <div className="bg-zinc-900/50 border border-white/5 rounded-3xl p-8 backdrop-blur-xl sticky top-8">
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-500" /> Spin the Wheel
          </h2>

          <div className="aspect-square relative mb-8">
            <SpinWheel 
              participants={participants} 
              isSpinning={isSpinning} 
              onComplete={onSpinComplete}
              winners={winners}
            />
          </div>

          <div className="space-y-4">
            {room.status === 'finished' ? (
              <div className="space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-500">Winners</h3>
                {winners.map((winner, i) => (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.2 }}
                    key={i} 
                    className="p-4 bg-emerald-500 text-zinc-950 font-black rounded-xl flex items-center justify-between"
                  >
                    <span>{winner}</span>
                    <Trophy className="w-4 h-4" />
                  </motion.div>
                ))}
                <button 
                  onClick={() => navigate('/')}
                  className="w-full py-4 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-xl transition-colors"
                >
                  Create New Giveaway
                </button>
              </div>
            ) : (
              <button 
                disabled={isSpinning || participants.length === 0 || room.status === 'open'}
                onClick={handleStartSpin}
                className="w-full py-5 bg-emerald-500 text-zinc-950 font-black text-xl rounded-2xl flex items-center justify-center gap-3 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                <Play className="w-6 h-6 fill-current" />
                {isSpinning ? 'SPINNING...' : room.status === 'open' ? 'CLOSE ENTRIES FIRST' : 'SPIN WHEEL'}
              </button>
            )}
            
            {room.status === 'open' && (
              <p className="text-xs text-center text-zinc-500 italic">
                Entries must be closed before you can spin.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
