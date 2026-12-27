// Only schema extensions participate in restore. Reuse the editor definitions
// without constructing an Editor, node views, or browser plugins.
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {TableKit} from '@tiptap/extension-table';
import {TextStyle,Color,FontSize} from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import {ParagraphDesign,PageBreak} from '../src/editor-extensions.mjs';
import {RedactionBar} from '../src/redaction-bar.mjs';
import {SafeFontFamily} from '../src/font-extension.mjs';
import {DesignedImage,TableDesign} from '../src/object-design.mjs';
import {BlockRevision} from '../src/block-review.mjs';
import {FormatChangeMark,ParagraphFormatReview,withReviewCodeBlocks} from '../src/format-review.mjs';
import {CommentMark,CommentAnchor,ChangeMark} from '../src/review.mjs';
import {ColumnSection} from '../src/sections.mjs';
import {DesignCanvasNode} from '../src/design-model.mjs';
import {TableOfContentsNode,FootnoteNode} from '../src/references.mjs';
import {Superscript,Subscript} from '../src/writing-tools.mjs';

export const extensions=[RedactionBar,withReviewCodeBlocks(StarterKit).configure({link:{openOnClick:false,autolink:true,protocols:['http','https','mailto']}}),
 DesignedImage.configure({allowBase64:true}),TextAlign.configure({types:['heading','paragraph']}),
 TableKit.configure({table:{resizable:false}}),TableDesign,TextStyle,Color,SafeFontFamily,FontSize,ParagraphDesign,PageBreak,
 BlockRevision,CommentMark,CommentAnchor,ChangeMark,FormatChangeMark,ParagraphFormatReview,
 ColumnSection,DesignCanvasNode,Superscript,Subscript,TableOfContentsNode,FootnoteNode,Highlight.configure({multicolor:true})];
