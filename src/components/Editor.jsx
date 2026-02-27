import React, { useState, useEffect, useRef, useCallback } from 'react';

// Debounce helper
const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

const Editor = ({ onLogEvent }) => {
  const [content, setContent] = useState('');
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  
  const textareaRef = useRef(null);
  
  // Global functions support
  const highlightCountRef = useRef(0);
  const stateRef = useRef({ content: '', historySize: 1 });
  const chordStateRef = useRef({ active: false, timer: null });

  useEffect(() => {
    window.getHighlightCallCount = () => highlightCountRef.current;
    window.getEditorState = () => stateRef.current;
  }, []);

  const updateState = (newContent, pushHistory = true) => {
    if (pushHistory) {
      setUndoStack(prev => [...prev, content]);
      setRedoStack([]);
      stateRef.current.historySize = undoStack.length + 2; // +1 for current, +1 for new
    } else {
      // Re-eval historySize during undo/redo
      stateRef.current.historySize = undoStack.length + 1;
    }
    
    setContent(newContent);
    stateRef.current.content = newContent;
  };

  const dummyHighlight = useCallback(
    debounce(() => {
      highlightCountRef.current += 1;
    }, 150),
    []
  );

  const handleInput = (e) => {
    const newContent = e.target.value;
    updateState(newContent);
    dummyHighlight();
    onLogEvent({ type: e.type, key: e.nativeEvent.data || 'Input', code: '', modifiers: '' });
  };

  const handleKeyDown = (e) => {
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const isModifier = isMac ? e.metaKey : e.ctrlKey;
    
    // Log Keydown
    let modifiers = [];
    if (e.ctrlKey) modifiers.push('Ctrl');
    if (e.metaKey) modifiers.push('Cmd');
    if (e.shiftKey) modifiers.push('Shift');
    if (e.altKey) modifiers.push('Alt');
    
    onLogEvent({ type: e.type, key: e.key, code: e.code, modifiers: modifiers.join('+') });

    // 1. Save (Ctrl/Cmd + S)
    if (isModifier && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onLogEvent({ type: 'Action', key: 'Save', code: '', modifiers: '' });
      return;
    }

    // 2. Undo (Ctrl/Cmd + Z)
    if (isModifier && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      if (undoStack.length > 0) {
        const previousContent = undoStack[undoStack.length - 1];
        setRedoStack(prev => [...prev, content]);
        setUndoStack(prev => prev.slice(0, -1));
        
        setContent(previousContent);
        stateRef.current.content = previousContent;
        stateRef.current.historySize = undoStack.length; // because we removed one
        onLogEvent({ type: 'Action', key: 'Undo', code: '', modifiers: '' });
      }
      return;
    }

    // 3. Redo (Ctrl/Cmd + Shift + Z)
    if (isModifier && e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (redoStack.length > 0) {
        const nextContent = redoStack[redoStack.length - 1];
        setUndoStack(prev => [...prev, content]);
        setRedoStack(prev => prev.slice(0, -1));

        setContent(nextContent);
        stateRef.current.content = nextContent;
        stateRef.current.historySize = undoStack.length + 2;
        onLogEvent({ type: 'Action', key: 'Redo', code: '', modifiers: '' });
      }
      return;
    }

    // 4. Toggle Comment (Ctrl/Cmd + /)
    if (isModifier && e.key === '/') {
      e.preventDefault();
      
      const textarea = textareaRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      
      const beforeStr = content.substring(0, start);
      const selectedStr = content.substring(start, end);
      const afterStr = content.substring(end);
      
      // Find the start of the line
      const lastNewline = beforeStr.lastIndexOf('\n');
      const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;
      
      // We will simplify by just toggling comment on the first line of selection or current line
      let modifiedContent = content;
      const lineText = content.substring(lineStart, content.indexOf('\n', lineStart) !== -1 ? content.indexOf('\n', lineStart) : content.length);
      
      let newCursorPos = start;
      
      if (lineText.startsWith('// ')) {
        // Remove comment
        modifiedContent = content.substring(0, lineStart) + lineText.substring(3) + content.substring(lineStart + lineText.length);
        newCursorPos -= 3;
      } else {
        // Add comment
        modifiedContent = content.substring(0, lineStart) + '// ' + lineText + content.substring(lineStart + lineText.length);
        newCursorPos += 3;
      }
      
      updateState(modifiedContent);
      
      // Restore cursor position slightly delayed to allow render
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = Math.max(0, newCursorPos);
      }, 0);
      
      return;
    }

    // 5. Chord Shortcut (Ctrl/Cmd + K -> Ctrl/Cmd + C)
    if (isModifier && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      chordStateRef.current.active = true;
      if (chordStateRef.current.timer) clearTimeout(chordStateRef.current.timer);
      chordStateRef.current.timer = setTimeout(() => {
        chordStateRef.current.active = false;
      }, 2000);
      return;
    }

    if (isModifier && e.key.toLowerCase() === 'c' && chordStateRef.current.active) {
      e.preventDefault();
      clearTimeout(chordStateRef.current.timer);
      chordStateRef.current.active = false;
      onLogEvent({ type: 'Action', key: 'Chord Success', code: '', modifiers: 'Chord' });
      return;
    } else if (e.key !== 'Control' && e.key !== 'Meta' && e.key !== 'Shift' && e.key !== 'Alt') {
      // Any other structural key breaks the chord
      chordStateRef.current.active = false;
    }

    // 6. Tab / Shift+Tab Indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      
      const beforeStr = content.substring(0, start);
      const afterStr = content.substring(start);
      const lastNewline = beforeStr.lastIndexOf('\n');
      const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;
      
      if (!e.shiftKey) {
        // Indent 2 spaces
        const newContent = beforeStr + '  ' + afterStr;
        updateState(newContent);
        setTimeout(() => {
          textarea.selectionStart = textarea.selectionEnd = start + 2;
        }, 0);
      } else {
        // Outdent
        const lineText = content.substring(lineStart);
        if (lineText.startsWith('  ')) {
          const newContent = content.substring(0, lineStart) + lineText.substring(2);
          updateState(newContent);
          setTimeout(() => {
            textarea.selectionStart = textarea.selectionEnd = Math.max(0, start - 2);
          }, 0);
        }
      }
      return;
    }

    // 7. Enter (Preserve Indentation)
    if (e.key === 'Enter') {
      e.preventDefault();
      const textarea = textareaRef.current;
      const start = textarea.selectionStart;
      
      const beforeStr = content.substring(0, start);
      const afterStr = content.substring(start);
      
      const lastNewline = beforeStr.lastIndexOf('\n');
      const currentLine = beforeStr.substring(lastNewline === -1 ? 0 : lastNewline + 1);
      
      // Matches leading spaces
      const match = currentLine.match(/^(\s+)/);
      const indentation = match ? match[1] : '';
      
      const newContent = beforeStr + '\n' + indentation + afterStr;
      updateState(newContent);
      
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 1 + indentation.length;
      }, 0);
      return;
    }
  };

  const handleCompositionStart = (e) => {
    onLogEvent({ type: e.type, key: e.data || '', code: '', modifiers: '' });
  };
  const handleCompositionUpdate = (e) => {
    onLogEvent({ type: e.type, key: e.data || '', code: '', modifiers: '' });
  };
  const handleCompositionEnd = (e) => {
    onLogEvent({ type: e.type, key: e.data || '', code: '', modifiers: '' });
  };
  const handleKeyUp = (e) => {
    onLogEvent({ type: e.type, key: e.key, code: e.code, modifiers: '' });
  };

  return (
    <div className="editor-panel" data-test-id="editor-container">
      <div className="panel-header">
        <h2>Code Editor</h2>
        <div className="actions">
          <span className="badge">JS React</span>
          <span className="badge">UTF-8</span>
        </div>
      </div>
      <textarea
        ref={textareaRef}
        data-test-id="editor-input"
        className="editor-textarea"
        value={content}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onCompositionStart={handleCompositionStart}
        onCompositionUpdate={handleCompositionUpdate}
        onCompositionEnd={handleCompositionEnd}
        placeholder="Type some code here... Try Ctrl+S, Tab, Ctrl+/, etc."
        spellCheck="false"
      />
    </div>
  );
};

export default Editor;
