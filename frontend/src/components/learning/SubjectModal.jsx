import React, { useState, useEffect } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

const THEME_COLORS = [
  { label: 'Turquoise', hex: '#178582' },
  { label: 'Navy Blue', hex: '#0A1828' },
  { label: 'Gold', hex: '#BFA181' },
  { label: 'Emerald', hex: '#059669' },
  { label: 'Indigo', hex: '#4F46E5' },
  { label: 'Purple', hex: '#7C3AED' },
  { label: 'Rose', hex: '#E11D48' },
  { label: 'Amber', hex: '#D97706' },
];

export default function SubjectModal({
  isOpen,
  onClose,
  onSave,
  initialSubject = null,
  activeSemesterId = null,
  allSemesters = [],
}) {
  const isEditing = Boolean(initialSubject && initialSubject.id);

  const [semesterId, setSemesterId] = useState(
    initialSubject?.semesterId ? String(initialSubject.semesterId) : (activeSemesterId ? String(activeSemesterId) : '')
  );
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [credits, setCredits] = useState('');
  const [instructor, setInstructor] = useState('');
  const [color, setColor] = useState('#178582');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialSubject) {
        setSemesterId(String(initialSubject.semesterId || activeSemesterId || ''));
        setName(initialSubject.name || '');
        setCode(initialSubject.code || '');
        setCredits(initialSubject.credits != null ? String(initialSubject.credits) : '');
        setInstructor(initialSubject.instructor || '');
        setColor(initialSubject.color || '#178582');
        setDescription(initialSubject.description || '');
      } else {
        setSemesterId(activeSemesterId ? String(activeSemesterId) : (allSemesters[0]?.id ? String(allSemesters[0].id) : ''));
        setName('');
        setCode('');
        setCredits('4');
        setInstructor('');
        setColor('#178582');
        setDescription('');
      }
      setError('');
    }
  }, [isOpen, initialSubject, activeSemesterId, allSemesters]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Subject name is required.');
      return;
    }

    if (!semesterId) {
      setError('Please select an academic semester for this subject.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        semesterId: Number(semesterId),
        name: trimmedName,
        code: code.trim() || null,
        credits: credits ? Number(credits) : null,
        instructor: instructor.trim() || null,
        color,
        icon: 'book',
        description: description.trim() || null,
      };

      await onSave(payload, initialSubject?.id);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save subject.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Academic Subject' : 'Add New Subject'}
      description="Create a subject container to organize topics, lecture slides, study notes, and quizzes."
      footer={
        <div className="flex justify-end gap-2.5">
          <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="subject-form" isLoading={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Subject'}
          </Button>
        </div>
      }
    >
      <form id="subject-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Target Semester *
          </label>
          <select
            required
            value={semesterId}
            onChange={(e) => setSemesterId(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
          >
            {allSemesters.map((s) => (
              <option key={s.id} value={s.id}>
                🎓 {s.name} {s.isCurrent ? '(Current)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Subject Name *
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
              placeholder="e.g. Database Management Systems"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Subject Code
            </label>
            <input
              type="text"
              maxLength={50}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
              placeholder="e.g. CS301"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Instructor / Professor
            </label>
            <input
              type="text"
              maxLength={100}
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
              placeholder="e.g. Dr. Edgar Codd"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Course Credits
            </label>
            <input
              type="number"
              min="0"
              max="20"
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
              placeholder="e.g. 4"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1.5">
            Subject Tag Color
          </label>
          <div className="flex flex-wrap gap-2">
            {THEME_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                className={`w-7 h-7 rounded-full transition-transform cursor-pointer border-2 ${
                  color === c.hex ? 'scale-115 border-white shadow-md' : 'border-transparent hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
                title={c.label}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Subject Description (Optional)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
            placeholder="Key syllabus topics, course objectives, or grading scheme..."
          />
        </div>
      </form>
    </Modal>
  );
}
