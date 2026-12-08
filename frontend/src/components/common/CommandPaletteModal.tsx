import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Search, X, BookOpen, User as UserIcon, FileText, ArrowRight } from 'lucide-react';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchResultItem {
  id: string;
  type: 'USER' | 'COURSE' | 'LESSON';
  title: string;
  subtitle: string;
  url: string;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else setQuery('');
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [coursesRes, usersRes] = await Promise.all([
          api.get('/courses'),
          api.get('/admin/users').catch(() => ({ data: { data: { users: [] } } })),
        ]);

        const items: SearchResultItem[] = [];

        // Courses
        const courses = coursesRes.data.data || [];
        courses.forEach((c: any) => {
          if (c.title.toLowerCase().includes(query.toLowerCase()) || (c.description && c.description.toLowerCase().includes(query.toLowerCase()))) {
            items.push({
              id: c.id,
              type: 'COURSE',
              title: c.title,
              subtitle: `Instructor: ${c.instructor?.fullName || 'N/A'} • Status: ${c.status || 'FREE'}`,
              url: `/instructor/courses/${c.id}`,
            });
          }

          if (c.modules) {
            c.modules.forEach((m: any) => {
              if (m.lessons) {
                m.lessons.forEach((l: any) => {
                  if (l.title.toLowerCase().includes(query.toLowerCase())) {
                    items.push({
                      id: l.id,
                      type: 'LESSON',
                      title: l.title,
                      subtitle: `Course: ${c.title} • Module: ${m.title}`,
                      url: `/student/courses/${c.id}/lessons/${l.id}`,
                    });
                  }
                });
              }
            });
          }
        });

        // Users
        const users = usersRes.data.data?.users || [];
        users.forEach((u: any) => {
          if (u.fullName.toLowerCase().includes(query.toLowerCase()) || u.email.toLowerCase().includes(query.toLowerCase())) {
            items.push({
              id: u.id,
              type: 'USER',
              title: u.fullName,
              subtitle: `${u.email} • Role: ${u.role} • Status: ${u.status}`,
              url: '/admin',
            });
          }
        });

        setResults(items.slice(0, 10));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-950/70 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Search Bar */}
        <div className="p-4 border-b border-slate-200 flex items-center gap-3 bg-slate-50">
          <Search className="w-5 h-5 text-indigo-600" />
          <input
            type="text"
            autoFocus
            placeholder="Global search courses, lessons, users... (Esc to close)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none placeholder:text-slate-400"
          />
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 p-2">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-400 animate-pulse">Searching enterprise workspace...</div>
          ) : query && results.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No matching courses, lessons, or users found.</div>
          ) : !query ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Type keywords to search across the entire LMS platform. Press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[10px]">Esc</kbd> to exit.
            </div>
          ) : (
            results.map((item) => (
              <a
                key={`${item.type}-${item.id}`}
                href={item.url}
                onClick={onClose}
                className="p-3 rounded-xl flex items-center justify-between hover:bg-indigo-50/60 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-slate-100 group-hover:bg-indigo-100 text-slate-600 group-hover:text-indigo-600 transition-colors">
                    {item.type === 'COURSE' ? (
                      <BookOpen className="w-4 h-4" />
                    ) : item.type === 'LESSON' ? (
                      <FileText className="w-4 h-4" />
                    ) : (
                      <UserIcon className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-950">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.subtitle}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors" />
              </a>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
