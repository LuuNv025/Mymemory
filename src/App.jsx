import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import Auth from './components/Auth'
import {
  Plus, Search, Users, BookHeart, Sparkles, RefreshCw, Moon, Sun,
  LogOut, X, Calendar, MapPin, Quote, Trash2, Edit3, ArrowLeft,
  Phone, Cake, Heart, Check
} from 'lucide-react'

const MOODS = ['Bình yên', 'Biết ơn', 'Vui vẻ', 'Truyền cảm hứng', 'Suy ngẫm', 'Ấm áp']

export default function App() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark')

  // Dữ liệu chính
  const [people, setPeople] = useState([])
  const [memories, setMemories] = useState([])
  const [loadingData, setLoadingData] = useState(false)

  // Điều hướng & lọc
  const [activeTab, setActiveTab] = useState('memories') // 'memories' | 'people'
  const [selectedPersonId, setSelectedPersonId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTag, setActiveTag] = useState('Tất cả')
  const [randomIndex, setRandomIndex] = useState(0)

  // Modals
  const [showMemoryModal, setShowMemoryModal] = useState(false)
  const [editingMemory, setEditingMemory] = useState(null)
  const [showPersonModal, setShowPersonModal] = useState(false)
  const [editingPerson, setEditingPerson] = useState(null)

  // Form Khoảnh khắc
  const [memoryForm, setMemoryForm] = useState({
    event_date: new Date().toISOString().split('T')[0],
    content: '',
    quote: '',
    mood: 'Bình yên',
    location: '',
    next_time_note: '',
    personIds: [],
  })

  // Form Con người
  const [personForm, setPersonForm] = useState({
    name: '',
    nickname: '',
    tags: '',
    how_we_met: '',
    birthday: '',
    anchors: '',
    contact: '',
  })

  // Dark mode sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  // Auth listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setAuthLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Tải dữ liệu khi đã đăng nhập
  useEffect(() => {
    if (session) fetchAllData()
  }, [session])

  // Phím tắt Alt+N để ghi nhanh khoảnh khắc
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        openNewMemoryModal(selectedPersonId ? [selectedPersonId] : [])
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedPersonId])

  const fetchAllData = async () => {
    setLoadingData(true)
    const [peopleRes, memoriesRes] = await Promise.all([
      supabase.from('people').select('*').order('name', { ascending: true }),
      supabase
        .from('memories')
        .select(`
          *,
          memory_people (
            person_id,
            people ( id, name, nickname )
          )
        `)
        .order('event_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ])

    if (!peopleRes.error) setPeople(peopleRes.data || [])
    if (!memoriesRes.error) {
      const normalized = (memoriesRes.data || []).map((m) => ({
        ...m,
        linkedPeople: (m.memory_people || [])
          .map((mp) => mp.people)
          .filter(Boolean),
      }))
      setMemories(normalized)
      if (normalized.length > 0) {
        setRandomIndex(Math.floor(Math.random() * normalized.length))
      }
    }
    setLoadingData(false)
  }

  // --- CRUD CON NGƯỜI ---
  const openNewPersonModal = () => {
    setEditingPerson(null)
    setPersonForm({
      name: '',
      nickname: '',
      tags: '',
      how_we_met: '',
      birthday: '',
      anchors: '',
      contact: '',
    })
    setShowPersonModal(true)
  }

  const openEditPersonModal = (person) => {
    setEditingPerson(person)
    setPersonForm({
      name: person.name || '',
      nickname: person.nickname || '',
      tags: (person.tags || []).join(', '),
      how_we_met: person.how_we_met || '',
      birthday: person.birthday || '',
      anchors: person.anchors || '',
      contact: person.contact || '',
    })
    setShowPersonModal(true)
  }

  const savePerson = async (e) => {
    e.preventDefault()
    const payload = {
      name: personForm.name.trim(),
      nickname: personForm.nickname.trim() || null,
      tags: personForm.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      how_we_met: personForm.how_we_met.trim() || null,
      birthday: personForm.birthday || null,
      anchors: personForm.anchors.trim() || null,
      contact: personForm.contact.trim() || null,
    }

    const { error } = editingPerson
      ? await supabase.from('people').update(payload).eq('id', editingPerson.id)
      : await supabase.from('people').insert(payload)

    if (error) {
      alert('Lỗi lưu hồ sơ: ' + error.message)
      return
    }
    setShowPersonModal(false)
    fetchAllData()
  }

  const deletePerson = async (personId) => {
    if (!confirm('Xóa hồ sơ người này? (Các kỉ niệm vẫn được giữ nguyên, chỉ gỡ gắn thẻ tên họ)')) return
    const { error } = await supabase.from('people').delete().eq('id', personId)
    if (error) {
      alert('Lỗi xóa: ' + error.message)
      return
    }
    if (selectedPersonId === personId) setSelectedPersonId(null)
    fetchAllData()
  }

  // --- CRUD KHOẢNH KHẮC ---
  const openNewMemoryModal = (defaultPersonIds = []) => {
    setEditingMemory(null)
    setMemoryForm({
      event_date: new Date().toISOString().split('T')[0],
      content: '',
      quote: '',
      mood: 'Bình yên',
      location: '',
      next_time_note: '',
      personIds: defaultPersonIds,
    })
    setShowMemoryModal(true)
  }

  const openEditMemoryModal = (memory) => {
    setEditingMemory(memory)
    setMemoryForm({
      event_date: memory.event_date,
      content: memory.content || '',
      quote: memory.quote || '',
      mood: memory.mood || 'Bình yên',
      location: memory.location || '',
      next_time_note: memory.next_time_note || '',
      personIds: memory.linkedPeople.map((p) => p.id),
    })
    setShowMemoryModal(true)
  }

  const saveMemory = async (e) => {
    e.preventDefault()
    const payload = {
      event_date: memoryForm.event_date,
      content: memoryForm.content.trim(),
      quote: memoryForm.quote.trim() || null,
      mood: memoryForm.mood || null,
      location: memoryForm.location.trim() || null,
      next_time_note: memoryForm.next_time_note.trim() || null,
    }

    let memoryId = editingMemory?.id

    if (editingMemory) {
      const { error } = await supabase.from('memories').update(payload).eq('id', memoryId)
      if (error) return alert('Lỗi cập nhật khoảnh khắc: ' + error.message)
      await supabase.from('memory_people').delete().eq('memory_id', memoryId)
    } else {
      const { data, error } = await supabase.from('memories').insert(payload).select().single()
      if (error) return alert('Lỗi tạo khoảnh khắc: ' + error.message)
      memoryId = data.id
    }

    if (memoryForm.personIds.length > 0) {
      const links = memoryForm.personIds.map((pid) => ({
        memory_id: memoryId,
        person_id: pid,
      }))
      const { error: linkError } = await supabase.from('memory_people').insert(links)
      if (linkError) alert('Đã lưu kỉ niệm nhưng lỗi gắn tên người: ' + linkError.message)
    }

    setShowMemoryModal(false)
    fetchAllData()
  }

  const deleteMemory = async (memoryId) => {
    if (!confirm('Bạn chắc chắn muốn xóa khoảnh khắc này?')) return
    const { error } = await supabase.from('memories').delete().eq('id', memoryId)
    if (error) return alert('Lỗi xóa: ' + error.message)
    fetchAllData()
  }

  const togglePersonInForm = (pid) => {
    setMemoryForm((prev) => ({
      ...prev,
      personIds: prev.personIds.includes(pid)
        ? prev.personIds.filter((id) => id !== pid)
        : [...prev.personIds, pid],
    }))
  }

  // Danh sách Tag duy nhất
  const allTags = useMemo(() => {
    const set = new Set(['Tất cả'])
    people.forEach((p) => (p.tags || []).forEach((t) => set.add(t)))
    return Array.from(set)
  }, [people])

  // Lọc dữ liệu theo từ khóa & tag
  const filteredPeople = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return people.filter((p) => {
      const matchTag = activeTag === 'Tất cả' || (p.tags || []).includes(activeTag)
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.nickname || '').toLowerCase().includes(q) ||
        (p.anchors || '').toLowerCase().includes(q) ||
        (p.how_we_met || '').toLowerCase().includes(q)
      return matchTag && matchSearch
    })
  }, [people, searchQuery, activeTag])

  const filteredMemories = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return memories.filter((m) => {
      if (selectedPersonId) {
        const hasPerson = m.linkedPeople.some((p) => p.id === selectedPersonId)
        if (!hasPerson) return false
      }
      if (!q) return true
      return (
        m.content.toLowerCase().includes(q) ||
        (m.quote || '').toLowerCase().includes(q) ||
        (m.location || '').toLowerCase().includes(q) ||
        (m.next_time_note || '').toLowerCase().includes(q) ||
        m.linkedPeople.some((p) => p.name.toLowerCase().includes(q))
      )
    })
  }, [memories, searchQuery, selectedPersonId])

  const selectedPerson = people.find((p) => p.id === selectedPersonId)
  const serendipityMemory = memories[randomIndex]

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500">
        Đang tải...
      </div>
    )
  }

  if (!session) return <Auth />

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div
            onClick={() => {
              setSelectedPersonId(null)
              setActiveTab('memories')
            }}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="p-2 bg-indigo-600 text-white rounded-xl">
              <BookHeart className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg hidden sm:inline">Ký Ức & Con Người</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => openNewMemoryModal(selectedPersonId ? [selectedPersonId] : [])}
              title="Phím tắt: Alt + N"
              className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Ghi nhanh</span>
            </button>
            <button
              onClick={openNewPersonModal}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-sm font-medium rounded-xl transition cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Thêm người</span>
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Đổi giao diện Sáng / Tối"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Góc Kỉ niệm ngẫu nhiên (chỉ hiện ở màn hình chính) */}
        {!selectedPerson && serendipityMemory && activeTab === 'memories' && !searchQuery && (
          <div className="bg-gradient-to-br from-indigo-50 to-amber-50/60 dark:from-indigo-950/40 dark:to-slate-900 border border-indigo-100 dark:border-indigo-900/50 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 text-xs font-semibold uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Kỉ niệm ngẫu nhiên</span>
              </div>
              {memories.length > 1 && (
                <button
                  onClick={() =>
                    setRandomIndex((prev) => (prev + 1) % memories.length)
                  }
                  className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-indigo-600 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Đổi kỉ niệm
                </button>
              )}
            </div>
            <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
              {serendipityMemory.content}
            </p>
            {serendipityMemory.quote && (
              <p className="mt-2 pl-3 border-l-2 border-indigo-400 italic text-sm text-slate-600 dark:text-slate-400">
                “{serendipityMemory.quote}”
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{serendipityMemory.event_date}</span>
              {serendipityMemory.linkedPeople.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPersonId(p.id)}
                  className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 font-medium hover:underline cursor-pointer"
                >
                  @{p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chế độ xem chi tiết 1 người */}
        {selectedPerson ? (
          <div className="space-y-6">
            <button
              onClick={() => setSelectedPersonId(null)}
              className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-indigo-600 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Quay lại danh sách
            </button>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">
                    {selectedPerson.name}
                    {selectedPerson.nickname && (
                      <span className="ml-2 text-base font-normal text-slate-500">
                        ({selectedPerson.nickname})
                      </span>
                    )}
                  </h2>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(selectedPerson.tags || []).map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 text-xs rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openEditPersonModal(selectedPerson)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Sửa hồ sơ"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deletePerson(selectedPerson.id)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="Xóa hồ sơ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 text-sm">
                {selectedPerson.how_we_met && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-slate-400 block mb-1">
                      Lần đầu gặp gỡ
                    </span>
                    <p>{selectedPerson.how_we_met}</p>
                  </div>
                )}
                {selectedPerson.contact && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-1">
                      <Phone className="w-3.5 h-3.5" /> Liên hệ / Nơi sống
                    </span>
                    <p>{selectedPerson.contact}</p>
                  </div>
                )}
                {selectedPerson.birthday && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-1">
                      <Cake className="w-3.5 h-3.5" /> Ngày sinh / Cột mốc
                    </span>
                    <p>{selectedPerson.birthday}</p>
                  </div>
                )}
                {selectedPerson.anchors && (
                  <div className="sm:col-span-2">
                    <span className="text-xs uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-1">
                      <Heart className="w-3.5 h-3.5" /> Mỏ neo (Sở thích, tính cách, thói quen)
                    </span>
                    <p className="whitespace-pre-line text-slate-700 dark:text-slate-300">
                      {selectedPerson.anchors}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg">
                Dòng thời gian cùng {selectedPerson.name} ({filteredMemories.length})
              </h3>
              <button
                onClick={() => openNewMemoryModal([selectedPerson.id])}
                className="text-sm text-indigo-600 dark:text-indigo-400 font-medium hover:underline cursor-pointer"
              >
                + Thêm khoảnh khắc với người này
              </button>
            </div>
          </div>
        ) : (
          /* Thanh Tab + Tìm kiếm */
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
                <button
                  onClick={() => setActiveTab('memories')}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                    activeTab === 'memories'
                      ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Khoảnh khắc ({memories.length})
                </button>
                <button
                  onClick={() => setActiveTab('people')}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                    activeTab === 'people'
                      ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Con người ({people.length})
                </button>
              </div>

              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên, từ khóa, địa điểm..."
                  className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Lọc theo Tag khi ở tab Con người */}
            {activeTab === 'people' && allTags.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setActiveTag(tag)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                      activeTag === tag
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Nội dung chính */}
        {loadingData ? (
          <p className="text-center py-12 text-slate-500">Đang đồng bộ dữ liệu...</p>
        ) : activeTab === 'people' && !selectedPerson ? (
          /* Danh sách Con người */
          filteredPeople.length === 0 ? (
            <div className="text-center py-14 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
              <p className="text-slate-500 mb-3">Chưa có hồ sơ nào phù hợp.</p>
              <button
                onClick={openNewPersonModal}
                className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-xl cursor-pointer"
              >
                + Thêm người đầu tiên
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {filteredPeople.map((person) => {
                const count = memories.filter((m) =>
                  m.linkedPeople.some((lp) => lp.id === person.id)
                ).length
                return (
                  <div
                    key={person.id}
                    onClick={() => setSelectedPersonId(person.id)}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 hover:border-indigo-400 dark:hover:border-indigo-600 transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base">{person.name}</h3>
                        {person.nickname && (
                          <p className="text-xs text-slate-500">{person.nickname}</p>
                        )}
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {count} kỉ niệm
                      </span>
                    </div>
                    {person.anchors && (
                      <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {person.anchors}
                      </p>
                    )}
                    {(person.tags || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {person.tags.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 text-xs rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        ) : /* Danh sách Khoảnh khắc (Timeline) */
        filteredMemories.length === 0 ? (
          <div className="text-center py-14 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
            <p className="text-slate-500 mb-3">Chưa có khoảnh khắc nào được lưu.</p>
            <button
              onClick={() => openNewMemoryModal(selectedPersonId ? [selectedPersonId] : [])}
              className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-xl cursor-pointer"
            >
              + Ghi khoảnh khắc đầu tiên
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredMemories.map((memory) => (
              <article
                key={memory.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                      <Calendar className="w-3.5 h-3.5" /> {memory.event_date}
                    </span>
                    {memory.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {memory.location}
                      </span>
                    )}
                    {memory.mood && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                        {memory.mood}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditMemoryModal(memory)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Sửa"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteMemory(memory.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="Xóa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {memory.content}
                </p>

                {memory.quote && (
                  <div className="flex gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm italic text-slate-600 dark:text-slate-300">
                    <Quote className="w-4 h-4 shrink-0 text-indigo-400 mt-0.5" />
                    <span>{memory.quote}</span>
                  </div>
                )}

                {memory.next_time_note && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 rounded-xl">
                    <strong>Gợi ý lần gặp tới:</strong> {memory.next_time_note}
                  </p>
                )}

                {memory.linkedPeople.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {memory.linkedPeople.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setSelectedPersonId(p.id)}
                        className="px-2.5 py-1 text-xs font-medium rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer"
                      >
                        @{p.name}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </main>

      {/* MODAL THÊM / SỬA KHOẢNH KHẮC */}
      {showMemoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">
                {editingMemory ? 'Sửa khoảnh khắc' : 'Ghi nhanh khoảnh khắc'}
              </h3>
              <button onClick={() => setShowMemoryModal(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveMemory} className="space-y-4">
              {/* Chọn những người xuất hiện */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                  Cùng với ai? (Chọn 1 hoặc nhiều người)
                </label>
                {people.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    Bạn chưa thêm hồ sơ ai cả. Có thể lưu kỉ niệm trước rồi gắn tên sau.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl border border-slate-200 dark:border-slate-800">
                    {people.map((p) => {
                      const active = memoryForm.personIds.includes(p.id)
                      return (
                        <button
                          type="button"
                          key={p.id}
                          onClick={() => togglePersonInForm(p.id)}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                          {p.name}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Ngày</label>
                  <input
                    type="date"
                    required
                    value={memoryForm.event_date}
                    onChange={(e) => setMemoryForm({ ...memoryForm, event_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Cảm xúc</label>
                  <select
                    value={memoryForm.mood}
                    onChange={(e) => setMemoryForm({ ...memoryForm, mood: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {MOODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Điều đáng nhớ / Khoảnh khắc *
                </label>
                <textarea
                  required
                  rows={4}
                  value={memoryForm.content}
                  onChange={(e) => setMemoryForm({ ...memoryForm, content: e.target.value })}
                  placeholder="Hôm nay có chuyện gì vui, cử chỉ tử tế nào hoặc điều gì khiến bạn nhớ mãi..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Câu nói đọng lại (Tùy chọn)
                </label>
                <input
                  type="text"
                  value={memoryForm.quote}
                  onChange={(e) => setMemoryForm({ ...memoryForm, quote: e.target.value })}
                  placeholder="Một câu nói hay góc nhìn của họ..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Địa điểm</label>
                  <input
                    type="text"
                    value={memoryForm.location}
                    onChange={(e) => setMemoryForm({ ...memoryForm, location: e.target.value })}
                    placeholder="Quán cà phê, sân bóng..."
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Gợi ý cho lần gặp tới
                  </label>
                  <input
                    type="text"
                    value={memoryForm.next_time_note}
                    onChange={(e) =>
                      setMemoryForm({ ...memoryForm, next_time_note: e.target.value })
                    }
                    placeholder="Hỏi thăm dự án, tặng sách..."
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMemoryModal(false)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl cursor-pointer"
                >
                  Lưu khoảnh khắc
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA CON NGƯỜI */}
      {showPersonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">
                {editingPerson ? 'Cập nhật hồ sơ' : 'Thêm người mới'}
              </h3>
              <button onClick={() => setShowPersonModal(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={savePerson} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Tên *</label>
                  <input
                    type="text"
                    required
                    value={personForm.name}
                    onChange={(e) => setPersonForm({ ...personForm, name: e.target.value })}
                    placeholder="Nguyễn Minh Anh"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Biệt danh / Xưng hô
                  </label>
                  <input
                    type="text"
                    value={personForm.nickname}
                    onChange={(e) => setPersonForm({ ...personForm, nickname: e.target.value })}
                    placeholder="Anh Minh, Bé Na..."
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Phân nhóm (ngăn cách bằng dấu phẩy)
                </label>
                <input
                  type="text"
                  value={personForm.tags}
                  onChange={(e) => setPersonForm({ ...personForm, tags: e.target.value })}
                  placeholder="Bạn đại học, Đồng nghiệp, Gia đình"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Lần đầu gặp gỡ ở đâu / dịp nào?
                </label>
                <input
                  type="text"
                  value={personForm.how_we_met}
                  onChange={(e) => setPersonForm({ ...personForm, how_we_met: e.target.value })}
                  placeholder="Gặp trong chuyến đi tình nguyện hè 2026..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Sinh nhật</label>
                  <input
                    type="date"
                    value={personForm.birthday}
                    onChange={(e) => setPersonForm({ ...personForm, birthday: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Liên hệ / Nơi sống
                  </label>
                  <input
                    type="text"
                    value={personForm.contact}
                    onChange={(e) => setPersonForm({ ...personForm, contact: e.target.value })}
                    placeholder="Zalo / TP.HCM"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Mỏ neo (Tính cách, sở thích, thói quen, điều họ quan tâm)
                </label>
                <textarea
                  rows={3}
                  value={personForm.anchors}
                  onChange={(e) => setPersonForm({ ...personForm, anchors: e.target.value })}
                  placeholder="Thích uống trà sen, hay đọc sách tâm lý, rất biết lắng nghe..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPersonModal(false)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl cursor-pointer"
                >
                  Lưu hồ sơ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}