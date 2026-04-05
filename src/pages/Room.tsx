import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { doc, collection, onSnapshot, setDoc, serverTimestamp, query, orderBy, limit } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { Twitter, Users, Timer, Sparkles, CheckCircle2, AlertCircle, Trophy } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { nanoid } from 'nanoid';

interface Participant {
  id: string;
  username: string;
  timestamp: any;
}

export default function Room() {
  const { roomId } = useParams();
  const [user] = useAuthState(auth);
  const [room, setRoom] = useState<any>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [recentEntries, setRecentEntries] = useState<Participant[]>([]);
  const [username, setUsername] = useState(() => localStorage.getItem('spindrop_username') || '');
  const [isJoining, setIsJoining] = useState(false);
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [hasJoined, setHasJoined] = useState(false);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [myUsername, setMyUsername] = useState(() => localStorage.getItem('spindrop_username') || '');
  const winAudio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    winAudio.current = new Audio('https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3');
    return () => {
      if (winAudio.current) {
        winAudio.current.pause();
        winAudio.current = null;
      }
    };
  }, []);

  useEffect(() => {
    // Initialize guest ID if not present
    let gid = localStorage.getItem('spindrop_guest_id');
    if (!gid) {
      gid = nanoid();
      localStorage.setItem('spindrop_guest_id', gid);
    }
    setGuestId(gid);
  }, []);

  useEffect(() => {
    if (!roomId) return;

    const roomRef = doc(db, 'rooms', roomId);
    const unsubRoom = onSnapshot(roomRef, (doc) => {
      if (doc.exists()) {
        const data = { id: doc.id, ...doc.data() } as any;
        
        // Play win sound if user just became a winner
        if (data.status === 'finished' && data.winners?.includes(myUsername)) {
          if (winAudio.current) {
            winAudio.current.currentTime = 0;
            winAudio.current.play().catch(e => console.log('Audio play blocked:', e));
          }
        }
        
        setRoom(data);
      } else {
        toast.error('Room not found');
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, `rooms/${roomId}`));

    const participantsRef = collection(db, 'rooms', roomId, 'participants');
    const unsubParticipants = onSnapshot(participantsRef, (snapshot) => {
      const parts = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Participant[];
      setParticipants(parts);
      
      // Check if current user (auth or guest) has joined
      const currentId = user?.uid || guestId;
      const me = parts.find(p => p.id === currentId);
      if (me) {
        setHasJoined(true);
        setMyUsername(me.username);
        localStorage.setItem('spindrop_username', me.username);
      }
    }, (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/participants`));

    const recentQuery = query(participantsRef, orderBy('timestamp', 'desc'), limit(5));
    const unsubRecent = onSnapshot(recentQuery, (snapshot) => {
      setRecentEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Participant[]);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/participants`));

    return () => {
      unsubRoom();
      unsubParticipants();
      unsubRecent();
    };
  }, [roomId, user, guestId]);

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

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId || !room) return;
    
    // Use auth UID if available, otherwise guest ID
    const currentId = user?.uid || guestId;
    if (!currentId) {
      toast.error('Session error. Please refresh.');
      return;
    }

    if (room.status !== 'open') {
      toast.error('Entries are closed!');
      return;
    }

    const cleanHandle = username.trim().startsWith('@') ? username.trim() : `@${username.trim()}`;
    if (cleanHandle.length < 2) {
      toast.error('Invalid username');
      return;
    }

    // Check for duplicates
    if (participants.some(p => p.username.toLowerCase() === cleanHandle.toLowerCase())) {
      toast.error('This username has already joined!');
      return;
    }

    setIsJoining(true);
    try {
      const path = `rooms/${roomId}/participants/${currentId}`;
      await setDoc(doc(db, 'rooms', roomId, 'participants', currentId), {
        username: cleanHandle,
        timestamp: serverTimestamp(),
      });
      localStorage.setItem('spindrop_username', cleanHandle);
      setMyUsername(cleanHandle);
      toast.success('You are in!');
      setHasJoined(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/participants/${currentId}`);
    } finally {
      setIsJoining(false);
    }
  };

  if (!room) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  const isClosed = room.status !== 'open' || timeLeft === 'CLOSED';

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-zinc-900/50 border border-white/5 rounded-3xl overflow-hidden backdrop-blur-xl">
        {/* Header */}
        <div className="p-8 border-b border-white/5 bg-gradient-to-br from-zinc-900 to-zinc-950">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight mb-2">{room.title}</h1>
              <p className="text-zinc-500 flex items-center gap-2">
                <Users className="w-4 h-4" /> {participants.length} Participants
              </p>
            </div>
            <div className="bg-zinc-950 border border-white/10 px-4 py-2 rounded-xl text-center min-w-[100px]">
              <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mb-1">Time Left</div>
              <div className={`text-xl font-bold font-mono ${isClosed ? 'text-red-500' : 'text-emerald-400'}`}>
                {timeLeft}
              </div>
            </div>
          </div>

          {room.winners && room.winners.length > 0 && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-6 mt-4"
            >
              <h3 className="text-emerald-400 font-bold flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5" /> {room.status === 'finished' ? 'WINNERS ANNOUNCED!' : 'WINNERS SO FAR...'}
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {room.winners.map((winner: string, i: number) => (
                  <div key={i} className="bg-emerald-500 text-zinc-950 font-bold px-4 py-2 rounded-xl flex items-center justify-between">
                    <span>{winner}</span>
                    <Trophy className="w-4 h-4" />
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>

        {/* Content */}
        <div className="p-8">
          {room.status === 'finished' && hasJoined ? (
            <div className="text-center py-12">
              {room.winners.includes(myUsername) ? (
                <>
                  <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Trophy className="w-10 h-10 text-emerald-500" />
                  </div>
                  <h2 className="text-3xl font-black mb-2 text-emerald-400">YOU WON! 🎉</h2>
                  <p className="text-zinc-400">Congratulations! The host will contact you soon.</p>
                </>
              ) : (
                <>
                  <div className="w-20 h-20 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6">
                    <AlertCircle className="w-10 h-10 text-zinc-500" />
                  </div>
                  <h2 className="text-2xl font-bold mb-2">Better luck next time!</h2>
                  <p className="text-zinc-500">You weren't picked this time, but thanks for joining.</p>
                </>
              )}
            </div>
          ) : hasJoined ? (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-10 h-10 text-emerald-500" />
              </div>
              <h2 className="text-2xl font-bold mb-2">You're in the draw!</h2>
              <p className="text-zinc-500">Stay tuned for the live spin. Good luck!</p>
            </div>
          ) : isClosed ? (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-10 h-10 text-red-500" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Entries Closed</h2>
              <p className="text-zinc-500">You missed the entry window for this giveaway.</p>
            </div>
          ) : (
            <form onSubmit={handleJoin} className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-mono uppercase tracking-widest text-zinc-500 ml-1">Your X Username</label>
                <div className="relative">
                  <Twitter className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                  <input
                    required
                    type="text"
                    placeholder="@handle"
                    className="w-full bg-zinc-950 border border-white/10 rounded-2xl pl-14 pr-6 py-5 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all text-xl"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                  />
                </div>
              </div>
              <button
                disabled={isJoining}
                type="submit"
                className="w-full py-5 bg-emerald-500 text-zinc-950 font-black text-xl rounded-2xl flex items-center justify-center gap-3 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {isJoining ? 'JOINING...' : 'JOIN GIVEAWAY'}
              </button>
            </form>
          )}
        </div>

        {/* Live Feed */}
        <div className="bg-zinc-950/50 p-8 border-t border-white/5">
          <h3 className="text-xs font-mono uppercase tracking-widest text-zinc-500 mb-6 flex items-center gap-2">
            <Sparkles className="w-3 h-3" /> Recent Entries
          </h3>
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {recentEntries.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center justify-between p-4 bg-zinc-900/50 border border-white/5 rounded-xl"
                >
                  <span className="font-bold text-emerald-400">{entry.username}</span>
                  <span className="text-xs text-zinc-600 font-mono">
                    {entry.timestamp ? formatDistanceToNow(entry.timestamp.toDate(), { addSuffix: true }) : 'just now'}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
            {recentEntries.length === 0 && (
              <p className="text-center text-zinc-600 py-4 italic">No entries yet. Be the first!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
