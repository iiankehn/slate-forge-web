import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {TableKit} from '@tiptap/extension-table';
import {ParagraphDesign,PageBreak} from '../src/editor-extensions.mjs';
import {RedactionBar} from '../src/redaction-bar.mjs';
export const extensions=[StarterKit.configure({link:false}),TextAlign.configure({types:['heading','paragraph']}),TableKit,ParagraphDesign,PageBreak,RedactionBar];
