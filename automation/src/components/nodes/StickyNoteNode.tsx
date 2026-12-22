import type { NodeProps } from '@xyflow/react';
import { Trash2 } from 'lucide-react';
import React from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';
import type { StickyNoteData } from '../../types/workflow';

const COLORS: Record<StickyNoteData['color'], string> = {
  amber: 'rgba(245, 158, 11, 0.14)',
  teal: 'rgba(45, 212, 191, 0.14)',
  indigo: 'rgba(129, 140, 248, 0.14)',
  rose: 'rgba(244, 63, 94, 0.14)',
};

export const StickyNoteNode: React.FC<NodeProps> = ({ id, data }) => {
  const note = data as StickyNoteData;
  const { updateStickyNote, deleteNode } = useAutomationStore();

  return (
    <div className="oc-sticky" style={{ background: COLORS[note.color] }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <div style={{ display: 'flex', gap: 4 }} className="nodrag">
          {(['amber', 'teal', 'indigo', 'rose'] as const).map((c) => (
            <button
              key={c}
              onClick={() => updateStickyNote(id, { color: c })}
              style={{ width: 10, height: 10, borderRadius: '50%', border: 'none', background: COLORS[c].replace('0.14', '0.8'), cursor: 'pointer' }}
            />
          ))}
        </div>
        <button className="oc-btn oc-btn-ghost nodrag" style={{ padding: 2 }} onClick={() => deleteNode(id)}>
          <Trash2 size={11} />
        </button>
      </div>
      <textarea
        className="nodrag"
        value={note.text}
        onChange={(e) => updateStickyNote(id, { text: e.target.value })}
      />
    </div>
  );
};
