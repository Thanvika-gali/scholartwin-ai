import React, { useState, useEffect } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

export default function TopicModal({
  isOpen,
  onClose,
  onSave,
  initialTopic = null,
  subjectName = '',
}) {
  const isEditing = Boolean(initialTopic && initialTopic.id);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialTopic) {
        setName(initialTopic.name || '');
        setDescription(initialTopic.description || '');
      } else {
        setName('');
        setDescription('');
      }
      setError('');
    }
  }, [isOpen, initialTopic]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Topic title is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        name: trimmedName,
        description: description.trim() || null,
      }, initialTopic?.id);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save topic.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Topic in ${subjectName}` : `Add New Topic to ${subjectName}`}
      description="Create a concept unit (e.g. 'Normalization', 'SQL', 'Transactions') to group your study materials."
      footer={
        <div className="flex justify-end gap-2.5">
          <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="topic-form" isLoading={isSubmitting}>
            {isEditing ? 'Save Topic' : 'Add Topic'}
          </Button>
        </div>
      }
    >
      <form id="topic-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Topic Name *
          </label>
          <input
            type="text"
            required
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
            placeholder="e.g. Normalization (1NF, 2NF, 3NF, BCNF)"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Description / Key Concepts (Optional)
          </label>
          <textarea
            rows={3}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
            placeholder="Key formulas, algorithms, or learning objectives covered in this topic..."
          />
        </div>
      </form>
    </Modal>
  );
}
