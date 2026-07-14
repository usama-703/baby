import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { supabase } from './supabase';

const familyMembers = [
  {
    name: 'Father – Hamza',
    description: 'The loving father whose strength, kindness, and prayers protect this beautiful family.',
  },
  {
    name: 'Mother – Sunia',
    description: 'The caring mother whose endless love fills every corner of the home with warmth and mercy.',
  },
  {
    name: 'Big Sister – Miraal',
    description: 'Our sweet princess, now proudly welcoming her little baby brother with love, laughter, and endless cuddles.',
  },
  {
    name: 'Big Brother – Azlaan',
    description: 'Our brave little superhero, ready to protect, guide, and create unforgettable memories with his youngest brother.',
  },
  {
    name: 'Newborn – Yahya',
    description: 'The newest blessing from Allah, bringing endless smiles, joy, mercy, and happiness into our lives.',
  },
];

const galleryItems = [
  'Family Photo',
  'Baby Yahya',
  'Yahya with Mother',
  'Yahya with Father',
  'Yahya with Miraal',
  'Yahya with Azlaan',
];

const initialDuas = [];

export function formatTimestamp(value) {
  if (!value) return 'Just now';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Just now';

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.round(diffMs / 60_000);

  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes === 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes} min ago`;

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [duas, setDuas] = useState(initialDuas);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingDuas, setIsLoadingDuas] = useState(true);
  const [status, setStatus] = useState('');
  const [statusTone, setStatusTone] = useState('success');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingMessage, setEditingMessage] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (!supabase) {
      setStatus('Supabase is not configured yet. Please add your environment variables to enable the live Dua Wall.');
      setStatusTone('error');
      setIsLoadingDuas(false);
      return;
    }

    const fetchDuas = async () => {
      setIsLoadingDuas(true);
      const { data, error } = await supabase
        .from('duas')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        setStatus('We could not load the latest duas right now.');
        setStatusTone('error');
        setIsLoadingDuas(false);
        return;
      }

      const mapped = (data || [])
        .filter((item) => !item.deleted_at)
        .map((item) => ({
          id: item.id,
          name: item.name,
          message: item.message,
          created_at: item.created_at,
        }));

      setDuas(mapped);
      setIsLoadingDuas(false);
    };

    fetchDuas();

    const channel = supabase
      .channel('duas-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'duas' },
        (payload) => {
          if (payload.new?.deleted_at) {
            setDuas((current) => current.filter((item) => item.id !== payload.new.id));
            return;
          }

          const nextItem = {
            id: payload.new.id,
            name: payload.new.name,
            message: payload.new.message,
            created_at: payload.new.created_at,
          };

          setDuas((current) => [nextItem, ...current.filter((item) => item.id !== nextItem.id)]);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'duas' },
        (payload) => {
          if (payload.new?.deleted_at) {
            setDuas((current) => current.filter((item) => item.id !== payload.new.id));
            return;
          }

          const updatedItem = {
            id: payload.new.id,
            name: payload.new.name,
            message: payload.new.message,
            created_at: payload.new.created_at,
          };

          setDuas((current) => current.map((item) => (item.id === updatedItem.id ? updatedItem : item)));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'duas' },
        (payload) => {
          setDuas((current) => current.filter((item) => item.id !== payload.old.id));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const submitDua = async (event) => {
    event.preventDefault();
    if (!name.trim() || !message.trim()) {
      setStatus('Please share both your name and your dua.');
      setStatusTone('error');
      return;
    }

    if (!supabase) {
      setStatus('Supabase is not configured yet. Please add your environment variables to enable submissions.');
      setStatusTone('error');
      return;
    }

    setIsSubmitting(true);
    setStatus('');

    const { data, error } = await supabase
      .from('duas')
      .insert([{ name: name.trim(), message: message.trim() }])
      .select('*')
      .single();

    if (error) {
      setStatus('Your dua could not be shared right now. Please try again in a moment.');
      setStatusTone('error');
      setIsSubmitting(false);
      return;
    }

    const savedDua = {
      id: data.id,
      name: data.name,
      message: data.message,
      created_at: data.created_at,
    };

    setDuas((current) => [savedDua, ...current.filter((item) => item.id !== savedDua.id)]);
    setName('');
    setMessage('');
    setStatus('Your dua has been shared beautifully.');
    setStatusTone('success');
    setIsSubmitting(false);
  };

  const startEdit = (dua) => {
    setEditingId(dua.id);
    setEditingName(dua.name);
    setEditingMessage(dua.message);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
    setEditingMessage('');
  };

  const saveEdit = async (id) => {
    if (!editingName.trim() || !editingMessage.trim()) {
      setStatus('Please keep both the name and message filled in.');
      setStatusTone('error');
      return;
    }

    const { error } = await supabase
      .from('duas')
      .update({ name: editingName.trim(), message: editingMessage.trim() })
      .eq('id', id);

    if (error) {
      setStatus('Your dua could not be updated right now.');
      setStatusTone('error');
      return;
    }

    setStatus('Your dua was updated successfully.');
    setStatusTone('success');
    cancelEdit();
  };

  const deleteDua = async (id) => {
    if (!supabase) {
      setStatus('Supabase is not configured yet. Please add your environment variables to enable deletions.');
      setStatusTone('error');
      return;
    }

    if (!id) {
      setStatus('The selected dua could not be deleted because it is missing an identifier.');
      setStatusTone('error');
      return;
    }

    const deletedDua = duas.find((dua) => dua.id === id);
    if (!deletedDua) return;

    const { error: updateError } = await supabase
      .from('duas')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);

    if (updateError) {
      const { error: deleteError } = await supabase.from('duas').delete().eq('id', id);

      if (deleteError) {
        setStatus('Your dua could not be deleted right now.');
        setStatusTone('error');
        return;
      }
    }

    setDuas((current) => current.filter((dua) => dua.id !== id));
    setStatus('Your dua was deleted successfully.');
    setStatusTone('success');
  };

  const themeClasses = useMemo(() => ({
    shell: darkMode ? 'bg-[#16251f] text-[#f4ebdb]' : 'bg-[#fcf8f0] text-[#2b2a28]',
    card: darkMode ? 'bg-[#203a2d]/80 text-[#f4ebdb] border-[#8b7240]/30' : 'bg-white/70 text-[#2b2a28] border-[#c79b44]/20',
    muted: darkMode ? 'text-[#d9c9a8]' : 'text-[#6d5842]',
    accent: darkMode ? 'text-[#f0c776]' : 'text-[#c79b44]',
    button: darkMode ? 'bg-[#2b6a4f] text-[#f8efe2]' : 'bg-[#2b6a4f] text-[#fcf8f0]',
    soft: darkMode ? 'bg-[#233b30]/70' : 'bg-[#f7ebd4]/80',
  }), [darkMode]);

  return (
    <div className={`min-h-screen transition-colors duration-700 ${themeClasses.shell}`}>
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className={`absolute left-[-10%] top-[-5%] h-40 w-40 rounded-full blur-3xl ${darkMode ? 'bg-[#89b08b]/20' : 'bg-[#f7d8aa]/40'}`} />
          <div className={`absolute right-[-8%] top-[20%] h-48 w-48 rounded-full blur-3xl ${darkMode ? 'bg-[#c79b44]/20' : 'bg-[#f7ebd4]/70'}`} />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(199,155,68,0.08),transparent_35%)]" />
          {[...Array(10)].map((_, index) => (
            <span key={index} className={`absolute animate-twinkle ${index % 2 === 0 ? 'text-[#c79b44]' : 'text-[#2b6a4f]'}`} style={{ left: `${8 + index * 8}%`, top: `${8 + (index % 5) * 14}%`, fontSize: `${10 + (index % 3) * 3}px` }}>✦</span>
          ))}
          <div className="absolute left-[10%] top-[18%] h-8 w-12 rounded-full border border-white/60 opacity-60" />
          <div className="absolute right-[12%] top-[8%] h-10 w-16 rounded-full border border-white/60 opacity-60" />
          <div className="absolute left-[25%] top-[12%] h-10 w-14 rounded-full border border-white/60 opacity-40" />
          <div className="absolute bottom-[12%] right-[14%] h-10 w-10 rounded-full border border-white/60 opacity-50" />
          <div className="absolute bottom-[10%] left-[6%] h-16 w-20 rounded-full opacity-30" style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.7), transparent 70%)' }} />
        </div>

        <main className="relative mx-auto flex max-w-6xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
          <header className="flex items-center justify-between rounded-full border border-[#c79b44]/20 bg-white/50 px-3 py-2 shadow-soft backdrop-blur-md dark:bg-[#203a2d]/60">
            <div>
              <p className="text-[10px] uppercase tracking-[0.35em] text-[#2b6a4f]">Baby Yahya</p>
              <p className="text-[11px] text-[#6d5842]">A blessed beginning</p>
            </div>
            <button onClick={() => setDarkMode((value) => !value)} className="rounded-full border border-[#c79b44]/30 bg-[#fcf8f0] px-3 py-1 text-sm text-[#2b6a4f] shadow-sm transition hover:scale-105 dark:bg-[#16251f]">
              {darkMode ? '☀️' : '🌙'}
            </button>
          </header>

          <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="rounded-[32px] border border-[#c79b44]/20 bg-white/60 p-5 shadow-soft backdrop-blur-xl sm:p-7 lg:p-10">
            <div className="mb-4 flex justify-center">
              <div className="rounded-full border border-[#c79b44]/30 bg-[#fffaf1] px-4 py-2 text-center text-[17px] font-semibold text-[#2b6a4f] shadow-sm dark:bg-[#203a2d]/70">
                بِسْمِ ٱللّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
              </div>
            </div>
            <h1 className="text-center text-3xl font-semibold leading-tight sm:text-4xl lg:text-[3.2rem]">
              <span className="block text-[#2b6a4f]">Alhamdulillah!</span>
              <span className="mt-2 block text-[#2b2a28] dark:text-[#fff6e4]">Allah Has Blessed Our Family.</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-center text-base leading-7 text-[#6d5842] dark:text-[#e3d2b2]">
              With immense gratitude to Allah, we joyfully welcome our precious little blessing into our hearts and our home.
            </p>
            <div className="mt-6 flex justify-center">
              <a href="#family" className="rounded-full bg-[#2b6a4f] px-6 py-3 font-medium text-[#fcf8f0] shadow-lg shadow-[#2b6a4f]/20 transition hover:-translate-y-1 hover:shadow-xl">
                Meet Our Little Blessing ❤️
              </a>
            </div>
          </motion.section>

          <section id="family" className="rounded-[32px] border border-[#c79b44]/20 bg-white/55 p-5 shadow-soft backdrop-blur-xl sm:p-7">
            <div className="mb-5 text-center">
              <p className="text-sm uppercase tracking-[0.35em] text-[#c79b44]">Family</p>
              <h2 className="mt-2 text-2xl font-semibold text-[#2b2a28] dark:text-[#fff6e4]">Our Beautiful Family</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {familyMembers.map((member, index) => {
                const isYahya = member.name === 'Newborn – Yahya';

                return (
                  <motion.article
                    key={member.name}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: index * 0.08 }}
                    className={`relative overflow-hidden rounded-[24px] border p-4 shadow-sm ${isYahya ? 'border-[#c79b44]/30 bg-white/80 shadow-[0_20px_60px_rgba(43,106,79,0.16)] backdrop-blur-xl' : themeClasses.card}`}
                  >
                    {isYahya ? (
                      <>
                        <div className="absolute inset-0 rounded-[24px] bg-[radial-gradient(circle_at_top_left,rgba(199,155,68,0.14),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(43,106,79,0.12),transparent_45%)]" />
                        <div className="absolute right-[-10px] top-3 rotate-12 rounded-full bg-gradient-to-r from-[#c79b44] via-[#f2d695] to-[#c79b44] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#fffaf1] shadow-lg shadow-[#c79b44]/30">
                          ✨ NEWEST BLESSING ✨
                        </div>
                        <div className="absolute left-0 top-0 h-12 w-12 rounded-br-[24px] border-b border-r border-[#c79b44]/20" />
                        <div className="absolute bottom-0 right-0 h-12 w-12 rounded-tl-[24px] border-l border-t border-[#c79b44]/20" />
                      </>
                    ) : null}

                    <div className="relative flex items-start gap-3">
                      <div className={`flex ${isYahya ? 'h-16 w-16' : 'h-14 w-14'} items-center justify-center overflow-hidden rounded-full border border-[#c79b44]/30 bg-gradient-to-br from-[#f7ebd4] to-[#fffaf1] text-lg text-[#2b6a4f] shadow-inner ${isYahya ? 'shadow-[0_0_24px_rgba(43,106,79,0.16)]' : ''}`}>
                        {isYahya ? (
                          <img src="/baby-yahya.jpeg" alt="Baby Yahya" className="h-full w-full object-cover" />
                        ) : (
                          member.name.charAt(0)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className={`font-semibold ${isYahya ? 'text-xl text-[#2b2a28]' : 'text-lg'}`}>{member.name}</h3>
                        <p className={`mt-1 text-sm leading-7 ${isYahya ? 'text-[#6d5842]' : themeClasses.muted}`}>
                          {isYahya
                            ? 'The newest blessing from Allah, bringing endless smiles, joy, mercy, and happiness into our lives. May Allah bless him with a life full of Imaan, good health, wisdom, and endless barakah. Ameen.'
                            : member.description}
                        </p>
                        {isYahya ? <div className="mt-3 flex items-center justify-center text-[#c79b44]">☾ ✦ ✶</div> : null}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </section>

          <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} className="rounded-[32px] border border-[#c79b44]/20 bg-gradient-to-br from-[#fffaf1] via-[#f7ebd4] to-[#efe2c8] p-5 shadow-soft sm:p-7">
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <p className="text-sm uppercase tracking-[0.35em] text-[#2b6a4f]">Featured</p>
                <h2 className="mt-2 text-2xl font-semibold text-[#2b2a28]">Muhammad Yahya Hamza</h2>
                <p className="mt-3 text-base leading-7 text-[#6d5842]">
                  Welcome to the world, little Yahya. May Allah bless every step you take, fill your life with faith, knowledge, happiness, good health, and endless barakah. May your heart always remain close to Allah, and may you grow into a righteous, kind, and successful Muslim. Ameen.
                </p>
              </div>
              <div className="rounded-[28px] border border-[#c79b44]/30 bg-white/70 p-4 shadow-soft">
                <div className="relative overflow-hidden rounded-[24px] border border-[#c79b44]/20 p-0 aspect-[4/3] sm:aspect-[3/2]">
                  <img src="/baby-yahya.jpeg" alt="Baby Yahya" className="absolute inset-0 h-full w-full object-cover rounded-[24px]" />
                  <div className="absolute inset-0 rounded-[24px] bg-gradient-to-r from-black/6 via-transparent to-black/6" />
                </div>
              </div>
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} className="rounded-[32px] border border-[#c79b44]/20 bg-white/60 p-5 shadow-soft backdrop-blur-xl sm:p-7">
            <div className="text-center">
              <p className="text-sm uppercase tracking-[0.35em] text-[#c79b44]">Dua</p>
              <h2 className="mt-2 text-2xl font-semibold text-[#2b2a28] dark:text-[#fff6e4]">اللهم بارك له واجعله من الصالحين</h2>
              <p className="mt-3 text-lg text-[#2b6a4f]">O Allah, bless this child and make him among the righteous.</p>
            </div>
            <div className="mt-5 rounded-[24px] border border-[#c79b44]/20 bg-gradient-to-br from-[#fffaf1] to-[#f7ebd4] p-4 text-center text-base leading-8 text-[#6d5842] shadow-inner">
              May Allah grant Yahya a life filled with Imaan, wisdom, kindness, happiness, good health, success, and endless blessings. May He protect him from every harm and make him the coolness of his parents' eyes. Ameen.
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} className="rounded-[32px] border border-[#c79b44]/20 bg-white/65 p-5 shadow-soft backdrop-blur-xl sm:p-7">
            <div className="text-center">
              <p className="text-sm uppercase tracking-[0.35em] text-[#c79b44]">Message</p>
              <h2 className="mt-2 text-2xl font-semibold text-[#2b2a28] dark:text-[#fff6e4]">A Message to Our Precious Family</h2>
            </div>
            <div className="mt-5 rounded-[28px] border border-[#c79b44]/20 bg-gradient-to-br from-[#fffaf1] to-[#f7ebd4] p-5 text-base leading-8 text-[#4d3d2e] shadow-sm">
              Dear Hamza and Sunia, congratulations on the arrival of your beautiful baby boy, Yahya. Alhamdulillah for this priceless blessing. May Allah fill your home with peace, mercy, laughter, and countless beautiful memories. May Miraal and Azlaan always share an unbreakable bond of love, friendship, and protection with their little brother. May your family continue to grow in happiness, faith, health, and barakah for many years to come. Ameen.
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} className="relative overflow-hidden rounded-[32px] border border-[#c79b44]/20 bg-gradient-to-br from-[#f8f3e8] via-[#fffaf1] to-[#efe2c8] p-5 shadow-soft backdrop-blur-xl sm:p-7 lg:p-8">
            <div className="absolute inset-0 overflow-hidden rounded-[32px]">
              <div className="absolute left-[-8%] top-[-10%] h-32 w-32 rounded-full bg-[#2b6a4f]/10 blur-3xl" />
              <div className="absolute bottom-[-8%] right-[-4%] h-40 w-40 rounded-full bg-[#c79b44]/15 blur-3xl" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(199,155,68,0.16),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(43,106,79,0.16),transparent_40%)]" />
              <span className="absolute left-[8%] top-[16%] h-2.5 w-2.5 rounded-full bg-[#c79b44]/70" />
              <span className="absolute right-[14%] top-[24%] h-3 w-3 rounded-full bg-[#2b6a4f]/70" />
              <span className="absolute bottom-[18%] left-[18%] h-2 w-2 rounded-full bg-[#c79b44]/70" />
              <span className="absolute bottom-[14%] right-[20%] h-2.5 w-2.5 rounded-full bg-[#2b6a4f]/70" />
            </div>

            <div className="relative text-center">
              <p className="text-sm uppercase tracking-[0.35em] text-[#2b6a4f]">Sacred Name</p>
              <h2 className="mt-3 text-2xl font-semibold text-[#2b2a28] dark:text-[#fff6e4]">The Blessed Name – Yahya (يحيى)</h2>

              <div className="mx-auto mt-6 max-w-3xl rounded-[28px] border border-[#c79b44]/20 bg-white/70 p-5 shadow-[0_20px_60px_rgba(43,106,79,0.12)] backdrop-blur-sm sm:p-7">
                <p className="text-[clamp(3rem,8vw,5.5rem)] font-semibold leading-none tracking-[0.2em] text-[#2b6a4f]" style={{ textShadow: '0 0 24px rgba(199, 155, 68, 0.25)' }}>
                  يحيى
                </p>
                <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-[#6d5842] sm:text-lg">
                  Baby Yahya is named after Prophet Yahya (peace be upon him), one of the noble Prophets of Allah. This beautiful name was chosen by Allah Himself and mentioned in the Qur'an as a name of honour and purity.
                </p>
              </div>

              <div className="mx-auto mt-6 max-w-3xl rounded-[24px] border border-[#c79b44]/20 bg-[#fffaf1]/90 p-5 text-left shadow-sm sm:p-6">
                <p className="text-right text-[1.35rem] leading-loose text-[#2b2a28] sm:text-[1.5rem]">
                  يَا زَكَرِيَّا إِنَّا نُبَشِّرُكَ بِغُلَامٍ اسْمُهُ يَحْيَى لَمْ نَجْعَل لَّهُ مِن قَبْلُ سَمِيًّا
                </p>
                <p className="mt-4 text-sm leading-7 text-[#6d5842] sm:text-base">
                  “O Zakariyya, indeed We give you good news of a boy whose name will be Yahya. We have not assigned to anyone before this name.” — Surah Maryam 19:7
                </p>
              </div>

              <div className="mx-auto mt-6 max-w-3xl rounded-[24px] border border-[#c79b44]/20 bg-gradient-to-r from-[#fdf8ee] to-[#efe2c8] p-5 text-center shadow-inner sm:p-6">
                <p className="text-base leading-8 text-[#4d3d2e] sm:text-lg">
                  O Allah, bless Baby Yahya with strong faith, noble character, knowledge, good health, happiness, and a life filled with barakah. Make him a source of joy, mercy, and righteousness for his family and for all who know him. Ameen.
                </p>
              </div>
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} className="rounded-[32px] border border-[#c79b44]/20 bg-white/65 p-5 shadow-soft backdrop-blur-xl sm:p-7">
            <div className="text-center">
              <p className="text-sm uppercase tracking-[0.35em] text-[#c79b44]">Dua Wall</p>
              <h2 className="mt-2 text-2xl font-semibold text-[#2b2a28] dark:text-[#fff6e4]">Share Your Dua</h2>
            </div>
            <form onSubmit={submitDua} className="mt-5 space-y-3">
              <input value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-2xl border border-[#c79b44]/20 bg-[#fffaf1] px-4 py-3 outline-none ring-0" placeholder="Your first name" />
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows="4" className="w-full rounded-2xl border border-[#c79b44]/20 bg-[#fffaf1] px-4 py-3 outline-none ring-0" placeholder="Write your dua or congratulatory message" />
              <button disabled={isSubmitting} type="submit" className="w-full rounded-2xl bg-[#2b6a4f] px-4 py-3 font-medium text-[#fcf8f0] transition hover:opacity-90 disabled:opacity-70">
                {isSubmitting ? 'Submitting...' : 'Submit Dua'}
              </button>
              {status ? <p className={`text-sm ${statusTone === 'error' ? 'text-[#a44d3d]' : 'text-[#2b6a4f]'}`}>{status}</p> : null}
            </form>
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium text-[#2b2a28] dark:text-[#fff6e4]">Live public prayers</p>
                {isLoadingDuas ? <p className="text-sm text-[#6d5842]">Loading...</p> : null}
              </div>
              <div className="grid gap-3">
                {duas.map((dua, index) => (
                  <motion.article key={dua.id || `${dua.name}-${index}`} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} className="rounded-[22px] border border-[#c79b44]/20 bg-gradient-to-r from-[#fffaf1] to-[#f7ebd4] p-4 shadow-sm backdrop-blur-sm">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-white/70 text-lg shadow-sm">🤲</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-[#2b2a28]">{dua.name.split(' ')[0]}</p>
                          <p className="text-[11px] text-[#6d5842]">{formatTimestamp(dua.created_at)}</p>
                        </div>
                        {editingId === dua.id ? (
                          <div className="mt-2 space-y-2">
                            <input value={editingName} onChange={(event) => setEditingName(event.target.value)} className="w-full rounded-2xl border border-[#c79b44]/20 bg-[#fffaf1] px-3 py-2 text-sm outline-none" />
                            <textarea value={editingMessage} onChange={(event) => setEditingMessage(event.target.value)} rows="3" className="w-full rounded-2xl border border-[#c79b44]/20 bg-[#fffaf1] px-3 py-2 text-sm outline-none" />
                            <div className="flex gap-2">
                              <button type="button" onClick={() => saveEdit(dua.id)} className="rounded-full bg-[#2b6a4f] px-3 py-2 text-sm text-[#fcf8f0]">Save</button>
                              <button type="button" onClick={cancelEdit} className="rounded-full border border-[#c79b44]/20 px-3 py-2 text-sm text-[#6d5842]">Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="mt-2 text-sm leading-7 text-[#6d5842]">{dua.message}</p>
                            <div className="mt-3 flex gap-2">
                              <button type="button" onClick={() => startEdit(dua)} className="rounded-full border border-[#c79b44]/20 px-3 py-2 text-sm text-[#2b6a4f]">Edit</button>
                              <button type="button" onClick={() => deleteDua(dua.id)} className="rounded-full border border-[#a44d3d]/20 px-3 py-2 text-sm text-[#a44d3d]">Delete</button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </div>
          </motion.section>

          <footer className="rounded-[32px] border border-[#c79b44]/20 bg-[#203a2d] p-6 text-center text-[#f5ebdb] shadow-soft">
            <p className="text-[18px] text-[#f4c965]">الحمد لله على نعمته</p>
            <p className="mt-2 text-sm text-[#e8d9b9]">All praise belongs to Allah for His countless blessings.</p>
            <p className="mt-5 text-sm text-[#fef7ea]">Made with love and heartfelt duas by Usama ❤️</p>
          </footer>
        </main>
      </div>

      <AnimatePresence>
        {selectedImage ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedImage(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1711]/80 p-4 backdrop-blur-md">
            <motion.div initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} transition={{ duration: 0.24 }} className="w-full max-w-md rounded-[24px] border border-[#c79b44]/20 bg-[#fffaf1] p-5 text-center shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-lg font-semibold text-[#2b2a28]">{selectedImage}</p>
                <button onClick={() => setSelectedImage(null)} className="rounded-full border border-[#c79b44]/20 px-3 py-1 text-sm text-[#2b6a4f]">Close</button>
              </div>
              <div className="flex h-56 items-center justify-center rounded-[20px] border border-dashed border-[#c79b44]/30 bg-gradient-to-br from-[#f7ebd4] to-[#fffaf1] text-4xl text-[#2b6a4f]">
                📷
              </div>
              <p className="mt-4 text-sm leading-7 text-[#6d5842]">A cherished memory of baby Yahya and his family.</p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default App;
