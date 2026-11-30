import React, { useState, useEffect } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Textarea } from '../ui/Input';

export default function SemesterModal({
  isOpen,
  onClose,
  onSave,
  initialSemester = null,
  nextSemesterNumber = 1,
}) {
  const isEditing = Boolean(initialSemester && initialSemester.id);

  const [semesterNumber, setSemesterNumber] = useState(nextSemesterNumber);
  const [name, setName] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialSemester) {
        setSemesterNumber(initialSemester.semesterNumber || 1);
        setName(initialSemester.name || '');
        setAcademicYear(initialSemester.academicYear || '');
        setIsCurrent(Boolean(initialSemester.isCurrent));
        setDescription(initialSemester.description || '');
        setStartDate(initialSemester.startDate || '');
        setEndDate(initialSemester.endDate || '');
      } else {
        setSemesterNumber(nextSemesterNumber);
        setName(`Semester ${nextSemesterNumber}`);
        setAcademicYear('');
        setIsCurrent(nextSemesterNumber === 1);
        setDescription('');
        setStartDate('');
        setEndDate('');
      }
      setError('');
    }
  }, [isOpen, initialSemester, nextSemesterNumber]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const num = Number(semesterNumber);
    if (!num || num < 1 || num > 16) {
      setError('Please provide a valid semester number between 1 and 16.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        semesterNumber: num,
        name: name.trim() || `Semester ${num}`,
        academicYear: academicYear.trim() || null,
        isCurrent,
        description: description.trim() || null,
        startDate: startDate || null,
        endDate: endDate || null,
      };

      await onSave(payload, initialSemester?.id);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save semester.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Academic Semester' : 'Create New Semester'}
      description="Organize your coursework, study documents, quizzes, and revision schedules by semester."
      footer={
        <div className="flex justify-end gap-2.5">
          <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="semester-form" isLoading={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Semester'}
          </Button>
        </div>
      }
    >
      <form id="semester-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Semester Number *
            </label>
            <input
              type="number"
              min="1"
              max="16"
              required
              value={semesterNumber}
              onChange={(e) => {
                const val = e.target.value;
                setSemesterNumber(val);
                if (!isEditing && (!name || name.startsWith('Semester '))) {
                  setName(`Semester ${val}`);
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
              placeholder="e.g. 1, 2, 5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Semester Display Name *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
              placeholder="e.g. Semester 1, Fall 2026"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Academic Year (Optional)
          </label>
          <input
            type="text"
            maxLength={50}
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
            placeholder="e.g. 2025-2026, Year 2"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Start Date (Optional)
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              End Date (Optional)
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-1 text-xs font-medium text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={isCurrent}
            onChange={(e) => setIsCurrent(e.target.checked)}
            className="w-4 h-4 rounded border-border-default text-brand-teal focus:ring-brand-teal"
          />
          <span>Set as my current active semester</span>
        </label>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Notes / Description (Optional)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
            placeholder="Key academic goals or focus areas for this semester..."
          />
        </div>
      </form>
    </Modal>
  );
}
