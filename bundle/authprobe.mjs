#!/usr/bin/env node
import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path) {
      const ctrl = callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visit_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = visit_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path) {
      const ctrl = await callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visitAsync_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path) {
      if (typeof visitor === "function")
        return visitor(key, node, path);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path);
      return void 0;
    }
    function replaceNode(key, path, node) {
      const parent = path[path.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines2 = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines2.push(`%TAG ${handle} ${prefix}`);
        }
        return lines2.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path, value) {
      let v = value;
      for (let i = path.length - 1; i >= 0; --i) {
        const k = path[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path, value) {
        if (isEmptyPath(path))
          this.add(value);
        else {
          const [key, ...rest] = path;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        const [key, ...rest] = path;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json2 = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json2;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json2[i]; ch; ch = json2[++i]) {
        if (ch === " " && json2[i + 1] === "\\" && json2[i + 2] === "n") {
          str += json2.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json2[i + 1]) {
            case "u":
              {
                str += json2.slice(start, i);
                const code = json2.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json2.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json2[i + 2] === '"' || json2.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json2.slice(start, i) + "\n\n";
                while (json2[i + 2] === "\\" && json2[i + 3] === "n" && json2[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json2[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json2.slice(start) : json2;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify2 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify2(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines2 = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines2.push("");
          addCommentBefore(ctx, lines2, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines2.push("");
            addCommentBefore(ctx, lines2, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines2.push(blockItemPrefix + str2);
      }
      let str;
      if (lines2.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines2[0];
        for (let i = 1; i < lines2.length; ++i) {
          const line = lines2[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines2 = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines2.push("");
          addCommentBefore(ctx, lines2, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines2.push("");
            addCommentBefore(ctx, lines2, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines2.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines2.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines2.push(str);
        linesAtValue = lines2.length;
      }
      const { start, end } = flowChars;
      if (lines2.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines2.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines2)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines2.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines2, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines2.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num2 = typeof value === "number" ? value : Number(value);
      if (!isFinite(num2))
        return isNaN(num2) ? ".nan" : num2 < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num2 = Number(node.value);
        return isFinite(num2) ? num2.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines2 = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines2[i] = str.substr(o, lineWidth);
          }
          str = lines2.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num2 = Number(node.value);
        return isFinite(num2) ? num2.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num2 = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num2(60) + num2(p), num2(0));
      return sign === "-" ? num2(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num2 = (n) => n;
      if (typeof value === "bigint")
        num2 = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num2(-1);
      }
      const _60 = num2(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines2 = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines2.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines2.push("---");
      const ctx = stringify.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines2.length !== 1)
          lines2.unshift("");
        const cs = commentString(doc.commentBefore);
        lines2.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines2.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines2.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines2[lines2.length - 1] === "---") {
          lines2[lines2.length - 1] = `--- ${body}`;
        } else
          lines2.push(body);
      } else {
        lines2.push(stringify.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines2.push("...");
            lines2.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines2.push(`... ${cs}`);
          }
        } else {
          lines2.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines2[lines2.length - 1] !== "")
            lines2.push("");
          lines2.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines2.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr2 = replacer.filter(keyToStr).map(String);
          if (asStr2.length > 0)
            replacer = replacer.concat(asStr2);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        if (Collection.isEmptyPath(path)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        if (Collection.isEmptyPath(path))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path) {
        if (Collection.isEmptyPath(path))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        if (Collection.isEmptyPath(path)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json: json2, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json2,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep: sep2, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep2?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep2) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep2 ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep2, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep2 = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep2 + cb;
              sep2 = "";
              break;
            }
            case "newline":
              if (comment)
                sep2 += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap = fc.start.source === "{";
      const fcName = isMap ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep: sep2, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep2?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep2 && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap && !sep2 && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep2, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep2 ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap && !props.found && ctx.options.strict) {
              if (sep2)
                for (const st of sep2) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep2, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines2 = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines2.length;
      for (let i = lines2.length - 1; i >= 0; --i) {
        const content = lines2[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines2.length > 0 ? "\n".repeat(Math.max(1, lines2.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines2[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines2.length - 1; i >= chompStart; --i) {
        if (lines2[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep2 = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines2[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines2[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep2 + indent.slice(trimIndent) + content;
          sep2 = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep2 === " ")
            sep2 = "\n";
          else if (!prevMoreIndented && sep2 === "\n")
            sep2 = "\n\n";
          value += sep2 + indent.slice(trimIndent) + content;
          sep2 = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep2 === "\n")
            value += "\n";
          else
            sep2 = "\n";
        } else {
          value += sep2 + content;
          sep2 = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines2.length; ++i)
            value += "\n" + lines2[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines2 = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines2.push([split[i], split[i + 1]]);
      return lines2;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep2 = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep2 === "\n")
            res += sep2;
          else
            sep2 = "\n";
        } else {
          res += sep2 + lm;
          sep2 = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep2 + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head2 = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head2 }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head2 = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head2;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head2 }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep: sep2, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep2)
        for (const st of sep2)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path) => {
      let item = cst;
      for (const [field, index] of path) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path) => {
      const parent = visit.itemAtPath(cst, path.slice(0, -1));
      const field = path[path.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path, item, visitor) {
      let ctrl = visitor(item, path);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep2;
          if (scalar.end) {
            sep2 = scalar.end;
            sep2.push(this.sourceToken);
            delete scalar.end;
          } else
            sep2 = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep: sep2 }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep2 = it.sep;
                  sep2.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep: sep2 }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it.sep)
                this.stack.push(fs);
              else
                Object.assign(it, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep2 = fc.end.splice(1, fc.end.length);
            sep2.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep: sep2 }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse2(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse2;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/cli.ts
import { readFileSync as readFileSync9, writeFileSync, mkdirSync, existsSync as existsSync5 } from "node:fs";
import { parseArgs } from "node:util";
import { randomBytes as randomBytes3 } from "node:crypto";
import { join as join3 } from "node:path";
import { resolve as resolve2 } from "node:path";

// src/config.ts
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// src/tokens.ts
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";

// src/jwt.ts
import { createHmac } from "node:crypto";
var b64u = (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
var fromB64u = (s) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
function isJwt(token) {
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(token);
}
function decodeJwt(token) {
  if (!isJwt(token)) return null;
  const [h, p, s] = token.split(".");
  try {
    return {
      header: JSON.parse(fromB64u(h).toString("utf8")),
      payload: JSON.parse(fromB64u(p).toString("utf8")),
      signature: s
    };
  } catch {
    return null;
  }
}
function encode(header, payload, signature2) {
  return `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(payload))}.${signature2}`;
}
function algNone(token) {
  const d = decodeJwt(token);
  return d ? encode({ ...d.header, alg: "none" }, d.payload, "") : null;
}
function badSignature(token) {
  const d = decodeJwt(token);
  if (!d) return null;
  const sig = d.signature || "AAAA";
  const flipped = (sig[0] === "A" ? "B" : "A") + sig.slice(1);
  return `${token.split(".").slice(0, 2).join(".")}.${flipped}`;
}
function tamperedClaims(token) {
  const d = decodeJwt(token);
  if (!d) return null;
  const payload = { ...d.payload, scope: "admin *", roles: ["admin"], sub: "tampered-subject" };
  const [h, , s] = token.split(".");
  return `${h}.${b64u(JSON.stringify(payload))}.${s}`;
}
function weakHmac(token, secret = "") {
  const d = decodeJwt(token);
  if (!d) return null;
  const head2 = b64u(JSON.stringify({ ...d.header, alg: "HS256" }));
  const body = b64u(JSON.stringify(d.payload));
  const sig = b64u(createHmac("sha256", secret).update(`${head2}.${body}`).digest());
  return `${head2}.${body}.${sig}`;
}
function untrustedKeyRef(token) {
  const d = decodeJwt(token);
  if (!d) return null;
  const head2 = b64u(JSON.stringify({ ...d.header, alg: "HS256", kid: "../../../../../../dev/null", jku: "https://untrusted.invalid/jwks.json" }));
  const body = b64u(JSON.stringify(d.payload));
  const sig = b64u(createHmac("sha256", "").update(`${head2}.${body}`).digest());
  return `${head2}.${body}.${sig}`;
}
function mintHs256(payload, secret, ttlSeconds = 600) {
  const now = Math.floor(Date.now() / 1e3);
  const header = { alg: "HS256", typ: "JWT" };
  const body = { iat: now, exp: now + ttlSeconds, ...payload };
  const input = `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(body))}`;
  return `${input}.${b64u(createHmac("sha256", secret).update(input).digest())}`;
}
var CLIENT_CLAIMS = ["azp", "client_id", "cid", "appid", "app_id"];
function unregisteredAppJwt(base, secret, clientId = "authprobe-unlisted-app") {
  const payload = { ...base };
  delete payload.exp;
  delete payload.iat;
  delete payload.nbf;
  delete payload.jti;
  const present = CLIENT_CLAIMS.filter((c) => c in payload);
  for (const c of present.length ? present : ["client_id", "azp"]) payload[c] = clientId;
  return mintHs256(payload, secret);
}
function signHs256(payload, secret, header = {}) {
  const input = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT", ...header }))}.${b64u(JSON.stringify(payload))}`;
  return `${input}.${b64u(createHmac("sha256", secret).update(input).digest())}`;
}
var nowS = () => Math.floor(Date.now() / 1e3);
var CLAIM_HOLDERS = ["scope", "scp", "roles", "role", "permissions", "groups", "authorities", "is_admin"];
function resignWith(token, secret, mutation) {
  const d = decodeJwt(token);
  if (!d) return null;
  const p = { ...d.payload };
  const t = nowS();
  switch (mutation) {
    case "control":
      p.iat = t;
      p.exp = t + 600;
      delete p.nbf;
      break;
    case "no-exp":
      p.iat = t;
      delete p.exp;
      delete p.nbf;
      break;
    case "future-nbf":
      p.iat = t;
      p.nbf = t + 3600;
      p.exp = t + 7200;
      break;
    case "expired":
      p.exp = 1;
      p.nbf = 1;
      delete p.iat;
      break;
    case "wrong-aud":
      p.iat = t;
      p.exp = t + 600;
      delete p.nbf;
      p.aud = "https://authprobe.invalid/other-api";
      break;
    case "no-aud-azp":
      p.iat = t;
      p.exp = t + 600;
      delete p.nbf;
      delete p.aud;
      delete p.azp;
      break;
    case "wrong-iss":
      p.iat = t;
      p.exp = t + 600;
      delete p.nbf;
      p.iss = "https://authprobe.invalid/issuer";
      break;
    case "wrong-scope":
      p.iat = t;
      p.exp = t + 600;
      delete p.nbf;
      for (const k of CLAIM_HOLDERS) if (k in p) delete p[k];
      p.scope = "authprobe.no-such-scope";
      break;
  }
  return signHs256(p, secret, { alg: "HS256", ...typeof d.header.kid === "string" ? { kid: d.header.kid } : {} });
}
function selfSignedJwt(base) {
  const t = nowS();
  return signHs256({ sub: "authprobe", iss: "https://authprobe.invalid", iat: t, exp: t + 600, ...base ?? {} }, "authprobe-random-" + t);
}
var opaqueToken = () => Array.from({ length: 32 }, (_, i) => ((i * 7 + 3) % 16).toString(16)).join("");

// src/tokens.ts
var run = promisify(execFile);
async function fetchToken(c) {
  const u = new URL(c.url);
  const loopback = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(u.hostname);
  if (u.protocol !== "https:" && !loopback) throw new Error("refusing to send credentials over plain HTTP; use an https token URL");
  const grant = c.grant ?? "client_credentials";
  const body = new URLSearchParams({ grant_type: grant });
  if (grant === "password") {
    if (!c.username || !c.password) throw new Error("password grant needs a username and password");
    body.set("username", c.username);
    body.set("password", c.password);
  }
  if (c.scope) body.set("scope", c.scope);
  if (c.audience) body.set("audience", c.audience);
  const headers = { "content-type": "application/x-www-form-urlencoded", accept: "application/json" };
  if (c.clientId && c.clientSecret) {
    if (c.clientAuth === "jwt") {
      body.set("client_id", c.clientId);
      body.set("client_assertion_type", "urn:ietf:params:oauth:client-assertion-type:jwt-bearer");
      body.set("client_assertion", mintHs256({ iss: c.clientId, sub: c.clientId, aud: c.url, jti: randomUUID() }, c.clientSecret, 120));
    } else if ((c.clientAuth ?? "basic") === "basic") headers.authorization = `Basic ${Buffer.from(`${encodeURIComponent(c.clientId)}:${encodeURIComponent(c.clientSecret)}`).toString("base64")}`;
    else {
      body.set("client_id", c.clientId);
      body.set("client_secret", c.clientSecret);
    }
  } else if (c.clientId) body.set("client_id", c.clientId);
  else if (grant === "client_credentials") throw new Error("client credentials grant needs a client id and secret");
  const res = await fetch(c.url, { method: "POST", headers, body, redirect: "error", signal: AbortSignal.timeout(15e3) });
  if (!res.ok) {
    let detail = "";
    try {
      const j = await res.json();
      detail = j.error ? ` (${String(j.error).slice(0, 60)})` : "";
    } catch {
    }
    throw new Error(`token endpoint returned HTTP ${res.status}${detail}`);
  }
  const json2 = await res.json();
  if (!json2.access_token) throw new Error("token endpoint response has no access_token");
  return String(json2.access_token);
}
async function tokenFromCommand(argv) {
  const [cmd, ...args] = argv;
  const { stdout } = await run(cmd, args, { timeout: 3e4 });
  const t = stdout.trim();
  if (!t) throw new Error("token command produced no output");
  return t;
}
function tokenFromEnv(name) {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : void 0;
}
function secretForms(s) {
  const forms = /* @__PURE__ */ new Set([s]);
  const add = (x) => {
    if (x.length > 6) forms.add(x);
  };
  add(encodeURIComponent(s));
  add(encodeURI(s));
  add(encodeURIComponent(s).replace(/%20/g, "+"));
  add(JSON.stringify(s).slice(1, -1));
  add(JSON.stringify(s).slice(1, -1).replace(/\//g, "\\/"));
  add(Buffer.from(s).toString("base64"));
  add(Buffer.from(s).toString("base64url"));
  add(encodeURIComponent(encodeURIComponent(s)));
  if (/^[\w-]+\.[\w-]+\.\S*$/.test(s)) {
    for (const seg of s.split(".")) if (seg.length >= 16) add(seg);
  }
  const eq = s.indexOf("=");
  if (eq > 0 && eq < s.length - 8) add(s.slice(eq + 1));
  return [...forms].sort((a, b) => b.length - a.length);
}
function redact(text, secrets) {
  return redactSecrets(text.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"), secrets);
}
function redactSecrets(text, secrets) {
  let out = text;
  for (const s of secrets) if (s && s.length > 6) for (const f of secretForms(s)) out = out.split(f).join("[REDACTED]");
  return out;
}
function secretsOf(credentials, roles, extraHeaders) {
  const out = [];
  for (const v of Object.values(credentials)) if (typeof v === "string" && v.length > 6) out.push(v);
  for (const r of roles ?? []) out.push(r.token);
  for (const [k, v] of Object.entries(extraHeaders ?? {})) if (/auth|token|key|secret|cookie|session|csrf|bearer/i.test(k) && v.length > 6) out.push(v);
  return out;
}

// src/config.ts
function loadConfig(path) {
  const file = path ?? (existsSync(resolve("authprobe.config.json")) ? resolve("authprobe.config.json") : void 0);
  if (!file) return { config: {} };
  try {
    return { file, config: JSON.parse(readFileSync(file, "utf8")) };
  } catch (e) {
    throw new Error(`cannot read config ${file}: ${e.message}`);
  }
}
function selectEnv(config, name) {
  const e = config.environments?.[name];
  if (!e) throw new Error(`environment "${name}" not found in config (have: ${Object.keys(config.environments ?? {}).join(", ") || "none"})`);
  return e;
}
var isProduction = (name, env) => env?.production ?? (!!name && /^prod/i.test(name));
function resolveToken(label, raw, defaultUrl) {
  if (!raw) return {};
  const need = (n, what) => {
    if (!n) throw new Error(`${label}: ${what} env var name is not configured`);
    const v = tokenFromEnv(n);
    if (!v) throw new Error(`${label}: env var ${n} is empty or not set`);
    return v;
  };
  if (raw.tokenEnv) {
    const t = tokenFromEnv(raw.tokenEnv);
    if (t) return { token: t };
    if (!raw.url && !defaultUrl) throw new Error(`${label}: env var ${raw.tokenEnv} is empty or not set`);
  }
  const url = raw.url ?? defaultUrl;
  if (!url) throw new Error(`${label}: no token url (set "url" or --oauth-token-url)`);
  const grant = raw.grant ?? "client_credentials";
  const spec = { url, grant, scope: raw.scope, audience: raw.audience, clientAuth: raw.clientAuth };
  spec.clientId = raw.clientId ?? (raw.clientIdEnv ? need(raw.clientIdEnv, "client id") : void 0);
  spec.clientSecret = raw.clientSecret ?? (raw.clientSecretEnv ? need(raw.clientSecretEnv, "client secret") : void 0);
  if (grant === "password") {
    spec.username = raw.username ?? need(raw.usernameEnv, "username");
    spec.password = raw.password ?? need(raw.passwordEnv, "password");
  } else if (!spec.clientId || !spec.clientSecret) throw new Error(`${label}: a client id and secret are required for client_credentials (--client-id/--client-secret or the *-env flags)`);
  return { spec };
}

// src/jwks.ts
import { createPublicKey } from "node:crypto";
function pemFromJwks(doc, kid) {
  let j;
  try {
    j = JSON.parse(doc);
  } catch {
    throw new Error("JWKS is not valid JSON");
  }
  const keys = (j.keys ?? []).filter((k) => (k.kty === "RSA" || k.kty === "EC") && k.use !== "enc");
  if (!keys.length) throw new Error("JWKS contains no RSA or EC signing keys");
  const key = (kid ? keys.find((k) => k.kid === kid) : void 0) ?? keys[0];
  const pem = createPublicKey({ key, format: "jwk" }).export({ type: "spki", format: "pem" }).toString();
  return { pem, kid: key.kid, kty: key.kty };
}
async function fetchJwks(url, timeoutMs = 1e4) {
  const u = new URL(url);
  if (u.protocol !== "https:" && !["localhost", "127.0.0.1", "::1", "[::1]"].includes(u.hostname)) throw new Error("--jwks-url must use https (plain http only for localhost)");
  const res = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`JWKS request returned HTTP ${res.status}`);
  return await res.text();
}

// src/discover/dumps.ts
var BODY_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
var AUTO_METHODS = /* @__PURE__ */ new Set(["HEAD", "OPTIONS"]);
function templatePath(p) {
  return p.replace(/<(?:[\w.]+:)?(\w+)>/g, "{$1}").replace(/:([A-Za-z_]\w*)\([^)]*\)\??/g, "{$1}").replace(/:([A-Za-z_]\w*)\??/g, "{$1}").replace(/\*\w*/g, "{path}").replace(/\/{2,}/g, "/");
}
function lines(methods, path) {
  let m = [...new Set(methods.map((x) => x.toUpperCase().trim()).filter(Boolean))];
  if (m.length > 10) m = BODY_METHODS;
  m = m.filter((x) => !AUTO_METHODS.has(x) || m.length === 1);
  if (m.includes("GET")) m = m.filter((x) => x !== "HEAD");
  const t = templatePath(path.startsWith("/") ? path : `/${path}`);
  return m.map((x) => `${x} ${t}`);
}
function fromFastifyTree(text) {
  const out = [];
  const stack = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^([ │]*)[├└]── (.*)$/.exec(raw);
    if (!m) continue;
    const depth = m[1].length / 4;
    const mm = /^(.*?)\s*\(([A-Z, ]+)\)\s*$/.exec(m[2]);
    const frag = mm ? mm[1] : m[2].trim();
    stack.length = depth;
    stack[depth] = frag;
    if (mm) out.push(...lines(mm[2].split(","), stack.join("")));
  }
  return out;
}
function fromExpressList(doc) {
  const out = [];
  for (const r of doc) {
    if (typeof r?.path === "string" && Array.isArray(r.methods)) out.push(...lines(r.methods, r.path));
  }
  return out;
}
function fromFlaskTable(text) {
  const rows = text.split(/\r?\n/);
  const head2 = rows.findIndex((l) => /^\s*Endpoint\s+Methods\s+Rule\s*$/.test(l));
  if (head2 < 0) return [];
  const mi = rows[head2].indexOf("Methods");
  const ri = rows[head2].indexOf("Rule");
  const out = [];
  for (const l of rows.slice(head2 + 1)) {
    if (!l.trim() || /^-+\s/.test(l.trim())) continue;
    const methods = l.slice(mi, ri).trim();
    const rule = l.slice(ri).trim();
    if (methods && rule.startsWith("/")) out.push(...lines(methods.split(","), rule));
  }
  return out;
}
function parseRouteDump(text) {
  const t = text.trim();
  if (t.startsWith("[")) {
    try {
      const doc = JSON.parse(t);
      if (Array.isArray(doc) && doc.length && doc.every((r) => r && typeof r === "object" && typeof r.path === "string" && Array.isArray(r.methods))) return [...new Set(fromExpressList(doc))];
    } catch {
    }
    return null;
  }
  if (/^[ │]*[├└]── /m.test(text)) return [...new Set(fromFastifyTree(text))];
  if (/^\s*Endpoint\s+Methods\s+Rule\s*$/m.test(text)) return [...new Set(fromFlaskTable(text))];
  return null;
}

// src/samples.ts
function resolveRef(doc, node) {
  let n = node;
  const seen = /* @__PURE__ */ new Set();
  while (n && typeof n === "object" && typeof n.$ref === "string") {
    const ref = n.$ref;
    if (seen.has(ref) || !ref.startsWith("#/")) return {};
    seen.add(ref);
    n = ref.slice(2).split("/").reduce((acc, k) => acc?.[k.replace(/~1/g, "/").replace(/~0/g, "~")], doc);
  }
  return n ?? {};
}
var STR = {
  uuid: "00000000-0000-4000-8000-000000000001",
  date: "2024-01-01",
  "date-time": "2024-01-01T00:00:00Z",
  email: "authprobe@example.com",
  uri: "https://example.com",
  url: "https://example.com",
  hostname: "example.com",
  ipv4: "192.0.2.1",
  ipv6: "2001:db8::1",
  byte: "YXV0aHByb2Jl",
  password: "Authprobe-1",
  phone: "+15555550100"
};
function sampleValue(doc, schemaIn, depth = 0, stack = []) {
  if (depth > 6) return null;
  if (schemaIn && typeof schemaIn.$ref === "string") {
    if (stack.includes(schemaIn.$ref)) return null;
    stack = [...stack, schemaIn.$ref];
  }
  const s = resolveRef(doc, schemaIn);
  if (s.example !== void 0) return s.example;
  if (Array.isArray(s.examples) && s.examples.length) return s.examples[0];
  if (s.default !== void 0) return s.default;
  if (Array.isArray(s.enum) && s.enum.length) return s.enum[0];
  if (s.const !== void 0) return s.const;
  if (Array.isArray(s.allOf)) {
    const parts = s.allOf.map((p) => sampleValue(doc, p, depth + 1, stack));
    return parts.every((p) => p && typeof p === "object" && !Array.isArray(p)) ? Object.assign({}, ...parts) : parts[0];
  }
  for (const k of ["oneOf", "anyOf"]) if (Array.isArray(s[k]) && s[k].length) return sampleValue(doc, s[k][0], depth + 1, stack);
  const type = Array.isArray(s.type) ? s.type.find((t) => t !== "null") : s.type ?? (s.properties ? "object" : s.items ? "array" : void 0);
  switch (type) {
    case "integer":
    case "number": {
      let n = typeof s.minimum === "number" ? s.minimum : 1;
      if (typeof s.exclusiveMinimum === "number") n = s.exclusiveMinimum + 1;
      if (typeof s.maximum === "number" && n > s.maximum) n = s.maximum;
      return n;
    }
    case "boolean":
      return true;
    case "array":
      return [sampleValue(doc, s.items ?? {}, depth + 1, stack)];
    case "object": {
      const props = s.properties ?? {};
      const required = Array.isArray(s.required) ? s.required : [];
      const out = {};
      for (const [k, v] of Object.entries(props)) {
        const r = resolveRef(doc, v);
        if (r.readOnly) continue;
        if (required.includes(k) || r.example !== void 0) out[k] = sampleValue(doc, v, depth + 1, stack);
      }
      for (const k of required) if (!(k in out)) out[k] = "string";
      return out;
    }
    case "string":
    default: {
      let v = STR[s.format] ?? "string";
      if (typeof s.minLength === "number" && v.length < s.minLength) v = v.padEnd(s.minLength, "x");
      if (typeof s.maxLength === "number" && v.length > s.maxLength) v = v.slice(0, s.maxLength);
      return v;
    }
  }
}
function sampleParam(doc, param) {
  const p = resolveRef(doc, param);
  const s = resolveRef(doc, p.schema ?? p);
  const ex = p.example ?? s.example ?? s.default ?? (Array.isArray(s.enum) ? s.enum[0] : void 0);
  if (ex !== void 0) return String(ex);
  if (s.format === "uuid") return STR.uuid;
  if (s.type === "string" && !s.format && typeof s.minLength === "number" && s.minLength > 1) return "1".padEnd(s.minLength, "1");
  return "1";
}
function sampleBody(doc, op) {
  const rb = resolveRef(doc, op.requestBody);
  let media;
  let ct = "";
  if (rb && rb.content) {
    const types = Object.keys(rb.content);
    ct = types.find((t) => /^application\/json/.test(t)) ?? types.find((t) => /\+json$/.test(t)) ?? types.find((t) => /x-www-form-urlencoded/.test(t)) ?? types.find((t) => !/multipart|octet-stream|^image\//.test(t)) ?? "";
    media = ct ? rb.content[ct] : void 0;
  } else if (Array.isArray(op.parameters)) {
    const bp = op.parameters.map((p) => resolveRef(doc, p)).find((p) => p.in === "body");
    if (bp) {
      media = { schema: bp.schema, example: bp["x-example"] };
      ct = (op.consumes ?? doc.consumes ?? ["application/json"]).find((c) => /json/.test(c)) ?? "application/json";
    }
  }
  if (!media) return void 0;
  const ex = media.example ?? (media.examples && Object.values(media.examples)[0] ? resolveRef(doc, Object.values(media.examples)[0]).value : void 0);
  const value = ex !== void 0 ? ex : sampleValue(doc, media.schema ?? {});
  if (/x-www-form-urlencoded/.test(ct)) {
    const entries = value && typeof value === "object" ? Object.entries(value) : [];
    return { contentType: ct, data: new URLSearchParams(entries.map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)])).toString() };
  }
  return { contentType: ct, data: JSON.stringify(value) };
}

// src/openapi.ts
var METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
function sample(path) {
  return path.replace(/\{[^}]+\}/g, "1");
}
function endpointsFromOpenApi(doc) {
  const out = [];
  const globalSecurity = doc.security;
  const anySecurity = Array.isArray(globalSecurity) && globalSecurity.some((r) => r && Object.keys(r).length) || Object.values(doc.paths ?? {}).some((item) => METHODS.some((m) => Array.isArray(item?.[m]?.security) && item[m].security.some((r) => r && Object.keys(r).length)));
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const m of METHODS) {
      const op = item?.[m];
      if (!op) continue;
      const sec = op.security ?? globalSecurity;
      const explicitPublic = Array.isArray(sec) && (sec.length === 0 || sec.some((r) => r && Object.keys(r).length === 0));
      const hasSchemes = !!(doc.components?.securitySchemes && Object.keys(doc.components.securitySchemes).length) || !!(doc.securityDefinitions && Object.keys(doc.securityDefinitions).length);
      const impliedPublic = !Array.isArray(sec) && hasSchemes && anySecurity;
      const isPublic = explicitPublic || impliedPublic;
      const scopes = Array.isArray(sec) ? [...new Set(sec.flatMap((r) => Object.values(r ?? {}).flat()))] : [];
      const params = [...item.parameters ?? [], ...op.parameters ?? []].map((p) => resolveRef(doc, p)).filter((p) => p.in === "path");
      const values = new Map(params.map((p) => [p.name, sampleParam(doc, p)]));
      const requestPath = path.replace(/\{([^}]+)\}/g, (_x, n) => encodeURIComponent(values.get(n) ?? "1"));
      const requestBody = ["post", "put", "patch", "delete"].includes(m) ? sampleBody(doc, op) : void 0;
      out.push({ method: m.toUpperCase(), path, requestPath, public: isPublic, ...impliedPublic ? { publicReason: "spec declares no security requirement for this operation" } : {}, scopes, ...requestBody ? { requestBody } : {} });
    }
  }
  return out;
}
function endpointsFromList(text) {
  const dump = parseRouteDump(text);
  return (dump ? dump.join("\n") : text).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => {
    const [method, path] = l.split(/\s+/);
    return { method: method.toUpperCase(), path, requestPath: sample(path), public: false, scopes: [] };
  });
}
function markPublic(endpoints, patterns) {
  return endpoints.map(
    (e) => patterns.some((p) => e.path === p || p.endsWith("*") && e.path.startsWith(p.slice(0, -1))) ? { ...e, public: true } : e
  );
}
function markRestricted(endpoints, patterns) {
  return endpoints.map(
    (e) => patterns.some((p) => e.path === p || p.endsWith("*") && e.path.startsWith(p.slice(0, -1))) ? { ...e, restricted: true } : e
  );
}
function endpointsFromOwned(text) {
  return endpointsFromList(text).map((e) => ({ ...e, owned: true }));
}
function endpointsFromOtherOwned(text) {
  return endpointsFromList(text).map((e) => ({ ...e, ownedByOther: true }));
}

// src/discover/paths.ts
function normalizePath(raw) {
  let p = raw.trim();
  if (!p) return "/";
  p = p.replace(/\{\{\s*(\w+)\s*\}\}/g, "{$1}");
  p = p.replace(/\$\{\s*([\w.$]+)[^}]*\}/g, (_m, n) => `{${n.split(".").pop()}}`);
  p = p.replace(/\(\?P?<(\w+)>[^)]*\)/g, "{$1}");
  p = p.replace(/<(?:\w+:)?(\w+)>/g, "{$1}");
  p = p.replace(/\{(\w+)(?:[:?=*][^}]*)?\}/g, "{$1}");
  p = p.replace(/(^|\/):(\w+)(?:\([^)]*\))?\??/g, "$1{$2}");
  p = p.replace(/[?#].*$/, "");
  p = p.replace(/^\^/, "").replace(/\$$/, "");
  p = p.replace(/\(\.\*\)|\*+/g, "{wildcard}");
  if (/[()\\^|+]/.test(p)) return null;
  if (/\s/.test(p)) return null;
  p = "/" + p.replace(/^\/+/, "");
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p;
}
function joinPaths(...parts) {
  const joined = parts.filter((x) => !!x && x !== "/").map((x) => x.replace(/^\/+|\/+$/g, "")).filter(Boolean).join("/");
  return normalizePath(joined);
}
var compareKey = (path) => path.replace(/\{[^}]*\}/g, "{}").replace(/\/+$/, "") || "/";
function isSuffixOf(short, long) {
  const a = compareKey(short).split("/").filter(Boolean);
  const b = compareKey(long).split("/").filter(Boolean);
  if (!a.length || a.length >= b.length) return false;
  return a.every((seg, i) => seg === b[b.length - a.length + i]);
}

// src/discover/patterns.ts
var SUBJECT = /path|url|uri|route/i;
var Q = `["'\`]`;
var PREFIX_M = new RegExp(String.raw`(?<s>[\w$.]+)\s*\.\s*(?:startsWith|startswith|start_with\?|hasPrefix)\s*\(\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, "g");
var SUFFIX_M = new RegExp(String.raw`(?<s>[\w$.]+)\s*\.\s*(?:endsWith|endswith|end_with\?|hasSuffix)\s*\(\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, "g");
var PREFIX_F = new RegExp(String.raw`(?:strings\.HasPrefix|str_starts_with|hasPrefix|startsWith)\s*\(\s*(?<s>[\w$.()]+?)\s*,\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, "g");
var SUFFIX_F = new RegExp(String.raw`(?:strings\.HasSuffix|str_ends_with|hasSuffix|endsWith)\s*\(\s*(?<s>[\w$.()]+?)\s*,\s*(?<q>${Q})(?<v>\/[^"'\`\n]*)\k<q>\s*\)`, "g");
var EQ_L = new RegExp(String.raw`(?<s>[\w$.]*(?:path|Path|PATH|pathname|url|URL|uri|route)[\w$.]*)\s*(?:===?|==|\.equals\()\s*(?<q>${Q})(?<v>\/[^"'\`\n\s]*)\k<q>`, "g");
var EQ_R = new RegExp(String.raw`(?<q>${Q})(?<v>\/[^"'\`\n\s]*)\k<q>\s*(?:===?|==)\s*(?<s>[\w$.]*(?:path|Path|PATH|pathname|url|URL|uri|route)[\w$.]*)`, "g");
var METHOD_RE = /(?:\bmethod|\.Method|\bverb|REQUEST_METHOD|getMethod\(\))\W{0,12}?(?:===?|==|\.equals\(|\bis\b|\bin\b|:=)\W{0,3}(?:http\.Method|HttpMethod\.|Method\.)?["'`]?(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Get|Post|Put|Patch|Delete)\b/;
var norm = (s) => s.replace(/[\s$]/g, "");
var isComment = (line) => {
  const t = line.trimStart();
  return t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("--") || t.startsWith("#") && !t.startsWith("#[");
};
var lineOf = (text, index) => {
  let n = 1;
  for (let i = text.indexOf("\n"); i !== -1 && i < index; i = text.indexOf("\n", i + 1)) n++;
  return n;
};
var lineText = (text, index) => text.slice(text.lastIndexOf("\n", index) + 1, (text.indexOf("\n", index) + 1 || text.length + 1) - 1);
function collect(text, res) {
  const out = [];
  for (const re of res) {
    re.lastIndex = 0;
    let m;
    while (m = re.exec(text)) {
      if (!m.groups || isComment(lineText(text, m.index))) continue;
      if (!SUBJECT.test(m.groups.s) && !/^(?:p|u|r)$/.test(m.groups.s)) continue;
      out.push({ idx: m.index, end: m.index + m[0].length, subject: norm(m.groups.s), value: m.groups.v });
    }
  }
  return out.sort((a, b) => a.idx - b.idx);
}
function methodNear(text, from, to) {
  let a = text.lastIndexOf("\n", from) + 1;
  let b = text.indexOf("\n", to);
  if (b === -1) b = text.length;
  const continues = /(?:&&|\|\||\band\b|\bor\b|\()\s*$/;
  const prevStart = text.lastIndexOf("\n", a - 2) + 1;
  if (a > 0 && continues.test(text.slice(prevStart, a - 1))) a = prevStart;
  if (continues.test(text.slice(text.lastIndexOf("\n", b - 1) + 1, b))) {
    const nb = text.indexOf("\n", b + 1);
    b = nb === -1 ? text.length : nb;
  }
  const m = METHOD_RE.exec(text.slice(a, b));
  return m ? m[1].toUpperCase() : void 0;
}
var cleanPath = (p) => {
  if (/\s/.test(p) || p.length > 160) return null;
  const n = normalizePath(p);
  return n && n !== "/" ? n : null;
};
function scanHandRolled(text) {
  const out = /* @__PURE__ */ new Map();
  const add = (method, path, idx, confidence) => {
    if (!path) return;
    const m = method ?? "GET";
    const key = `${m} ${path}`;
    if (!out.has(key)) out.set(key, { method: m, path, line: lineOf(text, idx), confidence, methodGuessed: method === void 0 });
  };
  const prefixes = collect(text, [PREFIX_M, PREFIX_F]);
  const suffixes = collect(text, [SUFFIX_M, SUFFIX_F]);
  const usedSuffix = /* @__PURE__ */ new Set();
  for (const p of prefixes) {
    const s = suffixes.find((x) => x.subject === p.subject && Math.abs(x.idx - p.idx) <= 260 && !usedSuffix.has(x));
    const base = p.value.endsWith("/") ? p.value : p.value + "/";
    if (s) {
      usedSuffix.add(s);
      add(methodNear(text, Math.min(p.idx, s.idx), Math.max(p.end, s.end)), cleanPath(`${base}{id}${s.value}`), Math.min(p.idx, s.idx), "medium");
    } else if (p.value.endsWith("/") && p.value.length > 1) {
      add(methodNear(text, p.idx, p.end), cleanPath(`${p.value}{id}`), p.idx, "low");
    }
  }
  for (const hit of collect(text, [EQ_L, EQ_R])) add(methodNear(text, hit.idx, hit.end), cleanPath(hit.value), hit.idx, "medium");
  return [...out.values()];
}
var mk = (r, rel) => ({
  method: r.method,
  path: r.path,
  requestPath: r.path.replace(/\{[^}]+\}/g, "1"),
  public: false,
  scopes: [],
  sources: ["code"],
  refs: [{ source: "code", file: rel, line: r.line, framework: "hand-rolled router", confidence: r.confidence }],
  location: { file: rel, line: r.line },
  confidence: r.confidence
});
function endpointsFromHandRolled(file, text) {
  const found = [], candidates = [];
  let guessedMethod = 0;
  for (const r of scanHandRolled(text)) {
    if (r.methodGuessed) guessedMethod++;
    (r.confidence === "medium" ? found : candidates).push(mk(r, file.rel));
  }
  return { found, candidates, guessedMethod };
}
var QUERY_PATTERNS = [
  /\b(?:searchParams|params|query|qs|urlParams|queryParams|url\.searchParams)\s*\.\s*get\(\s*["'`]([A-Za-z_][\w.-]{0,40})["'`]/g,
  /\b(?:req|request|ctx|c)\s*\.\s*query\s*(?:\.\s*([A-Za-z_]\w{0,40})|\[\s*["'`]([A-Za-z_][\w.-]{0,40})["'`]\s*\])/g,
  /\brequest\s*\.\s*(?:args|GET|query_params)\s*(?:\.\s*get\(\s*|\[\s*)["']([A-Za-z_][\w.-]{0,40})["']/g,
  /\bURL\.Query\(\)\.Get\(\s*"([A-Za-z_][\w.-]{0,40})"/g,
  /\bc\.(?:DefaultQuery|Query|GetQuery)\(\s*"([A-Za-z_][\w.-]{0,40})"/g,
  /\$_GET\s*\[\s*["']([A-Za-z_][\w.-]{0,40})["']\s*\]/g,
  /\$request\s*->\s*query\(\s*["']([A-Za-z_][\w.-]{0,40})["']/g,
  /\bgetParameter\(\s*"([A-Za-z_][\w.-]{0,40})"\s*\)/g
];
function queryParamsIn(text) {
  const out = /* @__PURE__ */ new Set();
  for (const re of QUERY_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while (m = re.exec(text)) {
      const name = m.slice(1).find((x) => x !== void 0);
      if (name) out.add(name);
      if (out.size >= 8) return [...out];
    }
  }
  return [...out];
}
function sampleQueryValue(name) {
  if (/(^|_|-)(id|ids|page|limit|offset|size|count|top|skip|take|year|month|day|age|n)$|^(id|page|limit|offset|size|count)/i.test(name) || /Id$/.test(name)) return "1";
  if (/date|since|until|^from$|^to$|^start$|^end$/i.test(name)) return "2024-01-01";
  if (/email/i.test(name)) return "test@example.com";
  return "authprobe";
}
function attachQueryParams(files, endpoints, read) {
  const byFile = /* @__PURE__ */ new Map();
  for (const e of endpoints) if (e.location && (e.sources ?? []).includes("code")) byFile.set(e.location.file, [...byFile.get(e.location.file) ?? [], e]);
  const fileByRel = new Map(files.map((f) => [f.rel, f]));
  let attached = 0;
  for (const [rel, list] of byFile) {
    const f = fileByRel.get(rel);
    const text = f && read(f);
    if (!text) continue;
    const lines2 = text.split("\n");
    const starts = [...new Set(list.map((e) => e.location.line))].sort((a, b) => a - b);
    for (const e of list) {
      const start = e.location.line;
      const next = starts.find((x) => x > start) ?? lines2.length + 1;
      const block = lines2.slice(start - 1, Math.min(next - 1, start + 59)).join("\n");
      const names = queryParamsIn(block);
      if (names.length) {
        e.requiredQuery = [.../* @__PURE__ */ new Set([...e.requiredQuery ?? [], ...names])];
        attached++;
      }
    }
  }
  return attached;
}

// src/discover/guards.ts
var GUARDED = [
  /\[Authorize\b/,
  /@(login_required|jwt_required|token_required|auth_required|requires_auth|require_auth|permission_required|roles_required|PreAuthorize|PostAuthorize|Secured|RolesAllowed|Authorize|UseGuards|Authenticated|IsAuthenticated|RequiresAuthentication|Auth)\b/,
  /\bDepends\(\s*\w*(current_user|get_current|auth|verify|require|token|jwt)\w*/i,
  /\b(preHandler|onRequest|preValidation|beforeHandle|beforeEnter)\b\s*:\s*[^\n]*(auth|jwt|verify|guard|protect|session|token)/i,
  /\b(authenticate|requireAuth|requireLogin|isAuthenticated|ensureAuthenticated|ensureLoggedIn|checkJwt|jwtCheck|verifyToken|authMiddleware|authRequired|protect|requireUser|passport\.authenticate)\b/,
  /->middleware\(\s*\[?\s*['"](auth|auth:[\w-]+|verified|jwt\.auth)['"]/,
  /\b(before_action|before_filter)\s+:(authenticate\w*|require_login|authorize\w*)/,
  /permission_classes\s*=\s*\[[^\]]*(IsAuthenticated|IsAdminUser|DjangoModelPermissions)/,
  /\b(RequireAuth|AuthMiddleware|JWTMiddleware|AuthRequired|RequireLogin)\b/,
  /\.(authenticated|hasAuthority|hasRole|hasAnyRole)\(/
];
var ANONYMOUS = [
  /\[AllowAnonymous\b/,
  /@(AllowAnonymous|PermitAll|Public|SkipAuth|NoAuth|PublicRoute|AnonymousAllowed|OptionalAuth)\b/,
  /permission_classes\s*=\s*\[\s*AllowAny/,
  /\.permitAll\(\)/,
  /\bauth\s*:\s*(false|['"]none['"])/,
  /->withoutMiddleware\(/,
  /\bskip_before_action\s+:authenticate/
];
function guardFor(window) {
  for (const re of ANONYMOUS) {
    const m = re.exec(window);
    if (m) return { state: "anonymous", evidence: m[0].trim().slice(0, 60) };
  }
  for (const re of GUARDED) {
    const m = re.exec(window);
    if (m) return { state: "guarded", evidence: m[0].trim().slice(0, 60) };
  }
  return void 0;
}
function attachGuards(files, endpoints, read) {
  const byFile = /* @__PURE__ */ new Map();
  for (const e of endpoints) if (e.location && (e.sources ?? []).includes("code")) byFile.set(e.location.file, [...byFile.get(e.location.file) ?? [], e]);
  const fileByRel = new Map(files.map((f) => [f.rel, f]));
  let n = 0;
  for (const [rel, list] of byFile) {
    const f = fileByRel.get(rel);
    const text = f && read(f);
    if (!text) continue;
    const lines2 = text.split("\n");
    for (const e of list) {
      const at = e.location.line;
      const isDeco = (l) => /^\s*(@|\[[A-Z]|#\[)/.test(l);
      const parts = [];
      for (let k2 = at - 2; k2 >= 0 && isDeco(lines2[k2]) && at - 1 - k2 <= 8; k2--) parts.unshift(lines2[k2]);
      let k = at - 1;
      parts.push(lines2[k] ?? "");
      const opens = (l) => /[{};:)]\s*(\/\/.*|#.*)?$|=>\s*$/.test(l) && !/^\s*@/.test(l);
      if (!opens(lines2[k] ?? "")) for (k++; k < lines2.length && k <= at + 8; k++) {
        parts.push(lines2[k]);
        if (!isDeco(lines2[k]) && opens(lines2[k])) break;
      }
      const hit = guardFor(parts.join("\n"));
      if (hit) {
        e.guard = { ...hit, file: rel, line: at };
        n++;
      }
    }
  }
  return n;
}

// src/discover/index.ts
import { closeSync, existsSync as existsSync3, openSync, readFileSync as readFileSync7, readSync, realpathSync as realpathSync2 } from "node:fs";
import { join as join2 } from "node:path";

// src/discover/code.ts
import { readFileSync as readFileSync3 } from "node:fs";

// src/discover/rules.ts
var M = (s) => {
  const u = s.toUpperCase();
  return u === "ALL" || u === "ANY" || u === "REQUEST" || u === "MATCH" ? "GET" : u;
};
var route = (g, method = g.method ?? "GET") => g.path === void 0 ? [] : [{ method: M(method), path: g.path }];
var classFollows = (c) => /^\s*(?:@\w+(?:\s*\([^)]*\))?\s*|\[[^\]]*\]\s*)*(?:(?:public|private|protected|internal|final|abstract|open|sealed|static|partial|data)\s+)*(?:class|interface|object)\b/.test(c.text.slice(c.end, c.end + 500));
var firstString = (s) => /"([^"]*)"|'([^']*)'/.exec(s)?.slice(1).find((x) => x !== void 0);
var JS = ["js", "mjs", "cjs", "jsx", "ts", "tsx"];
var RULES = [
  // ---------- JavaScript / TypeScript ----------
  {
    framework: "express/koa/fastify",
    exts: JS,
    confidence: "medium",
    re: /\b(?:app|router|server|route|routes|fastify|\w+Router|\w+Routes|\w+App|\w+Server)\s*\.\s*(?<method>get|post|put|patch|delete|head|options|all)\s*(?:<[^()\n]*>)?\s*\(\s*(?<q>['"`])(?<path>\/[^'"`\n]*)\k<q>/g,
    map: (g) => route(g)
  },
  {
    framework: "express/koa/fastify",
    exts: JS,
    confidence: "medium",
    re: /\.route\(\s*(?<q>['"`])(?<path>\/[^'"`\n]*)\k<q>\s*\)/g,
    map: (g, c) => {
      const tail = c.text.slice(c.end, c.end + 700).split(";")[0];
      const out = [];
      for (const m of tail.matchAll(/(?:^|[)\s])\.\s*(get|post|put|patch|delete|all)\s*\(/g)) out.push({ method: M(m[1]), path: g.path });
      return out;
    }
  },
  {
    framework: "hapi/fastify-route",
    exts: JS,
    confidence: "medium",
    re: /method\s*:\s*['"`](?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)['"`]\s*,\s*(?:path|url)\s*:\s*['"`](?<path>\/[^'"`\n]*)['"`]/gi,
    map: (g) => route(g)
  },
  {
    framework: "hapi/fastify-route",
    exts: JS,
    confidence: "medium",
    re: /(?:path|url)\s*:\s*['"`](?<path>\/[^'"`\n]*)['"`]\s*,\s*method\s*:\s*['"`](?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)['"`]/gi,
    map: (g) => route(g)
  },
  {
    framework: "nestjs",
    exts: ["ts", "js"],
    confidence: "high",
    re: /@Controller\(\s*(?:(?<q>['"`])(?<path>[^'"`]*)\k<q>|\{[^}]*?path\s*:\s*(?<q2>['"`])(?<path2>[^'"`]*)\k<q2>)?/g,
    map: (g) => [{ prefix: g.path ?? g.path2 ?? "" }]
  },
  {
    framework: "nestjs",
    exts: ["ts", "js"],
    confidence: "high",
    re: /@(?<method>Get|Post|Put|Patch|Delete|Head|Options|All)\(\s*(?:(?<q>['"`])(?<path>[^'"`]*)\k<q>)?\s*\)/g,
    map: (g) => [{ method: M(g.method), path: g.path ?? "" }]
  },
  // ---------- Python ----------
  {
    framework: "flask/sanic/quart",
    exts: ["py"],
    confidence: "high",
    re: /@\w+(?:\.\w+)*\.route\(\s*(?<q>['"])(?<path>[^'"]*)\k<q>(?<rest>[^)]*)\)/g,
    map: (g) => {
      const ms = /methods\s*=\s*[[(]([^\])]*)[\])]/.exec(g.rest ?? "");
      const methods = ms ? [...ms[1].matchAll(/['"](\w+)['"]/g)].map((x) => M(x[1])) : ["GET"];
      return methods.map((method) => ({ method, path: g.path }));
    }
  },
  {
    framework: "fastapi/flask2",
    exts: ["py"],
    confidence: "high",
    re: /@\w+(?:\.\w+)*\.(?<method>get|post|put|patch|delete|head|options)\(\s*(?<q>['"])(?<path>[^'"]*)\k<q>/g,
    map: (g) => route(g)
  },
  {
    framework: "fastapi/flask2",
    exts: ["py"],
    confidence: "medium",
    re: /APIRouter\([^)]*?prefix\s*=\s*(?<q>['"])(?<path>[^'"]*)\k<q>/g,
    map: (g) => [{ prefix: g.path ?? "" }]
  },
  {
    framework: "aiohttp",
    exts: ["py"],
    confidence: "medium",
    re: /\b(?:web|routes|\w+_routes)\.(?<method>get|post|put|patch|delete)\(\s*(?<q>['"])(?<path>\/[^'"]*)\k<q>/g,
    map: (g) => route(g)
  },
  {
    framework: "django",
    files: /^urls?\.py$/,
    confidence: "low",
    re: /\b(?:path|re_path|url)\(\s*r?(?<q>['"])(?<path>[^'"]*)\k<q>\s*,(?!\s*include\s*\()/g,
    map: (g) => route(g, "GET")
  },
  // ---------- Java / Kotlin / Scala ----------
  {
    framework: "spring",
    exts: ["java", "kt", "kts", "groovy", "scala"],
    confidence: "high",
    re: /@(?<method>Get|Post|Put|Patch|Delete)Mapping\b(?:\s*\(\s*(?:(?:value|path)\s*=\s*)?\{?\s*"(?<path>[^"]*)")?/g,
    map: (g) => [{ method: M(g.method), path: g.path ?? "" }]
  },
  {
    framework: "spring",
    exts: ["java", "kt", "kts", "groovy", "scala"],
    confidence: "high",
    re: /@RequestMapping\s*\((?<args>[^)]*)\)/g,
    map: (g, c) => {
      const path = firstString(g.args ?? "") ?? "";
      if (classFollows(c)) return [{ prefix: path }];
      const ms = [...(g.args ?? "").matchAll(/(?:RequestMethod\.)?\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((x) => x[1]);
      return (ms.length ? ms : ["GET"]).map((method) => ({ method, path }));
    }
  },
  {
    framework: "jax-rs",
    exts: ["java", "kt"],
    confidence: "medium",
    re: /@Path\s*\(\s*"(?<path>[^"]*)"\s*\)/g,
    map: (g, c) => {
      if (classFollows(c)) return [{ prefix: g.path ?? "" }];
      const from = Math.max(0, c.start - 220);
      const win = c.text.slice(from, c.end + 220);
      let best;
      for (const m of win.matchAll(/@(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)) {
        const d = Math.abs(from + (m.index ?? 0) - c.start);
        if (!best || d < best.d) best = { v: m[1], d };
      }
      return best ? [{ method: best.v, path: g.path ?? "" }] : [];
    }
  },
  {
    framework: "ktor",
    exts: ["kt"],
    confidence: "medium",
    re: /^[ \t]*(?<method>get|post|put|patch|delete|head|options)\(\s*"(?<path>\/[^"]*)"\s*\)\s*\{/gm,
    map: (g) => route(g)
  },
  {
    framework: "play-routes",
    files: /^(routes|.*\.routes)$/,
    confidence: "high",
    re: /^(?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(?<path>\/\S*)\s+\S+/gm,
    map: (g) => route(g)
  },
  // ---------- C# / .NET ----------
  {
    framework: "aspnet",
    exts: ["cs"],
    confidence: "high",
    re: /\[\s*Route\(\s*"(?<path>[^"]*)"\s*\)\s*\]/g,
    map: (g, c) => {
      if (!classFollows(c)) return [];
      const cls = /class\s+(\w+?)(?:Controller)?\b/.exec(c.text.slice(c.end, c.end + 500))?.[1] ?? "";
      return [{ prefix: (g.path ?? "").replace(/\[controller\]/gi, cls.toLowerCase()) }];
    }
  },
  {
    framework: "aspnet",
    exts: ["cs"],
    confidence: "high",
    re: /\[\s*Http(?<method>Get|Post|Put|Patch|Delete|Head|Options)(?:\(\s*(?:Template\s*=\s*)?"(?<path>[^"]*)"[^)]*\))?\s*\]/g,
    map: (g) => [{ method: M(g.method), path: g.path ?? "" }]
  },
  {
    framework: "aspnet-minimal",
    exts: ["cs"],
    confidence: "high",
    re: /\.Map(?<method>Get|Post|Put|Patch|Delete)\(\s*"(?<path>[^"]*)"/g,
    map: (g) => route(g)
  },
  // ---------- Go ----------
  {
    framework: "go-http",
    exts: ["go"],
    confidence: "medium",
    re: /\b(?!(?:http|client|httpClient|resty|req|rest|cache|redis|db|ctx|c|r\.Header|viper|os)\.)\w+\.(?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Get|Post|Put|Patch|Delete|Head|Options)\(\s*"(?<path>\/[^"]*)"/g,
    map: (g) => route(g)
  },
  {
    framework: "go-http",
    exts: ["go"],
    confidence: "medium",
    re: /\.(?:HandleFunc|Handle)\(\s*"(?:(?<method>GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+)?(?<path>\/[^"\s]*)"(?:[^\n]*?\.Methods\(\s*"(?<m2>[A-Z]+)")?/g,
    map: (g) => route(g, g.method ?? g.m2 ?? "GET")
  },
  // ---------- Ruby ----------
  {
    framework: "rails-routes",
    files: /^routes\.rb$/,
    confidence: "medium",
    re: /^[ \t]*(?<method>get|post|put|patch|delete)\s+['"](?<path>[^'"]+)['"]/gm,
    map: (g) => route(g)
  },
  {
    framework: "rails-routes",
    files: /^routes\.rb$/,
    confidence: "low",
    re: /^[ \t]*resources?\s+:(?<name>\w+)/gm,
    map: (g) => {
      const n = g.name;
      return [
        { method: "GET", path: `/${n}` },
        { method: "POST", path: `/${n}` },
        { method: "GET", path: `/${n}/{id}` },
        { method: "PUT", path: `/${n}/{id}` },
        { method: "PATCH", path: `/${n}/{id}` },
        { method: "DELETE", path: `/${n}/{id}` }
      ];
    }
  },
  {
    framework: "sinatra/grape",
    exts: ["rb"],
    confidence: "medium",
    re: /^[ \t]*(?<method>get|post|put|patch|delete)\s+['"](?<path>\/[^'"]*)['"]/gm,
    map: (g) => route(g)
  },
  // ---------- PHP ----------
  {
    framework: "laravel",
    exts: ["php"],
    confidence: "high",
    re: /Route::(?<method>get|post|put|patch|delete|any|options|match)\(\s*(?:\[[^\]]*\]\s*,\s*)?['"](?<path>[^'"]*)['"]/g,
    map: (g) => route(g)
  },
  {
    framework: "symfony/laravel-attr",
    exts: ["php"],
    confidence: "high",
    re: /#\[Route\(\s*['"](?<path>[^'"]*)['"](?<rest>[^\n]*?)\)\s*\]/g,
    map: (g) => {
      const ms = /methods\s*:\s*\[\s*([^\]]*)\]/.exec(g.rest ?? "");
      const methods = ms ? [...ms[1].matchAll(/['"](\w+)['"]/g)].map((x) => M(x[1])) : ["GET"];
      return methods.map((method) => ({ method, path: g.path }));
    }
  },
  {
    framework: "slim",
    exts: ["php"],
    confidence: "medium",
    re: /\$\w+->(?<method>get|post|put|patch|delete)\(\s*['"](?<path>\/[^'"]*)['"]/g,
    map: (g) => route(g)
  },
  // ---------- Rust ----------
  {
    framework: "actix/rocket",
    exts: ["rs"],
    confidence: "high",
    re: /#\[(?<method>get|post|put|patch|delete|head|options)\(\s*"(?<path>[^"]*)"/g,
    map: (g) => route(g)
  },
  {
    framework: "axum",
    exts: ["rs"],
    confidence: "medium",
    re: /\.route\(\s*"(?<path>\/[^"]*)"\s*,\s*(?<method>get|post|put|patch|delete|head|options)\b/g,
    map: (g, c) => {
      const line = c.text.slice(c.end, c.end + 160).split("\n")[0];
      const extra = [...line.matchAll(/\.(get|post|put|patch|delete)\(/g)].map((x) => M(x[1]));
      return [g.method, ...extra].map((m) => ({ method: M(m), path: g.path }));
    }
  },
  // ---------- Elixir / Swift / C++ ----------
  {
    framework: "phoenix",
    exts: ["ex", "exs"],
    confidence: "medium",
    re: /^[ \t]*(?<method>get|post|put|patch|delete)\s+"(?<path>\/[^"]*)"/gm,
    map: (g) => route(g)
  },
  {
    framework: "vapor",
    exts: ["swift"],
    confidence: "medium",
    re: /\b(?:app|routes|\w+[Gg]roup|\w+Routes)\.(?<method>get|post|put|patch|delete)\((?<args>[^)]*)\)/g,
    map: (g) => {
      const segs = [];
      for (const part of (g.args ?? "").split(",")) {
        const m = /^\s*"([^"]*)"\s*$/.exec(part);
        if (m) segs.push(m[1]);
        else break;
      }
      return segs.length ? [{ method: M(g.method), path: segs.join("/") }] : [];
    }
  },
  {
    framework: "crow/httplib",
    exts: ["cpp", "cc", "cxx", "hpp", "h"],
    confidence: "medium",
    re: /CROW_ROUTE\(\s*\w+\s*,\s*"(?<path>[^"]*)"\s*\)(?:\s*\.methods\(\s*"(?<method>\w+)"_method)?/g,
    map: (g) => route(g, g.method ?? "GET")
  },
  {
    framework: "crow/httplib",
    exts: ["cpp", "cc", "cxx", "hpp", "h"],
    confidence: "medium",
    re: /\b\w+\.(?<method>Get|Post|Put|Patch|Delete)\(\s*"(?<path>\/[^"]*)"/g,
    map: (g) => route(g)
  }
];
var HINTS = [
  { exts: ["ts", "js"], re: /setGlobalPrefix\(\s*['"`]([^'"`]+)['"`]/g, note: (m) => `NestJS global prefix "${m[1]}" detected: route paths are relative to it (use --prefix /${m[1].replace(/^\//, "")})` },
  { exts: JS, re: /\.use\(\s*['"`](\/[\w\-/]+)['"`]\s*,\s*\w*[Rr]outer/g, note: (m) => `Express router mounted at "${m[1]}": routes in that router file are relative to it (use --prefix ${m[1]} if all routes share it)` },
  { exts: ["py"], re: /include_router\([^)]*?prefix\s*=\s*['"]([^'"]+)['"]/g, note: (m) => `FastAPI router included with prefix "${m[1]}": its routes are relative to it` },
  { exts: ["py"], re: /\binclude\(\s*['"]([\w.]+)['"]/g, note: (m) => `Django include("${m[1]}"): URLs from that module are relative to the including pattern` },
  { files: /^application.*\.(properties|ya?ml)$/, re: /(?:server\.servlet\.context-path|spring\.mvc\.servlet\.path)\s*[=:]\s*(\S+)/g, note: (m) => `Spring context/servlet path "${m[1]}": controller paths are relative to it (use --prefix ${m[1]})` },
  { exts: ["cs"], re: /\b(?:UsePathBase|MapGroup)\(\s*"([^"]+)"/g, note: (m) => `ASP.NET path base/group "${m[1]}": affected routes are relative to it` },
  { exts: ["rb"], re: /^\s*namespace\s+:(\w+)/gm, note: (m) => `Rails namespace :${m[1]}: routes inside it are under /${m[1]}` },
  { exts: ["php"], re: /Route::prefix\(\s*['"]([^'"]+)['"]\s*\)/g, note: (m) => `Laravel route prefix "${m[1]}": grouped routes are relative to it (api.php is usually under /api)` }
];
var CODE_EXTS = /* @__PURE__ */ new Set(["js", "mjs", "cjs", "jsx", "ts", "tsx", "py", "java", "kt", "kts", "scala", "groovy", "cs", "go", "rb", "php", "rs", "ex", "exs", "swift", "cpp", "cc", "cxx", "hpp", "h", "dart", "lua"]);

// src/discover/resolve.ts
import { readFileSync as readFileSync2 } from "node:fs";
import { posix } from "node:path";
var JS_EXT = /* @__PURE__ */ new Set(["js", "mjs", "cjs", "jsx", "ts", "tsx"]);
var JVM_EXT = /* @__PURE__ */ new Set(["java", "kt", "kts", "groovy", "scala"]);
function matchParen(t, open) {
  const o = t[open];
  const c = o === "(" ? ")" : o === "{" ? "}" : "]";
  let d = 0, q = "";
  for (let i = open; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === "\\") i++;
      else if (ch === q) q = "";
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      q = ch;
      continue;
    }
    if (ch === o) d++;
    else if (ch === c && --d === 0) return i;
  }
  return -1;
}
function splitTop(s) {
  const out = [];
  let d = 0, q = "", cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      cur += ch;
      if (ch === "\\") {
        cur += s[++i] ?? "";
      } else if (ch === q) q = "";
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      q = ch;
      cur += ch;
      continue;
    }
    if ("({[".includes(ch)) d++;
    else if (")}]".includes(ch)) d--;
    if (ch === "," && d === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
var lineAt = (t, i) => {
  let n = 1;
  for (let k = t.indexOf("\n"); k !== -1 && k < i; k = t.indexOf("\n", k + 1)) n++;
  return n;
};
var cat = (...p) => {
  const j = p.filter((x) => !!x).map((x) => x.replace(/^\/+|\/+$/g, "")).filter(Boolean).join("/");
  return j ? "/" + j : "";
};
function evalStr(expr, consts) {
  const s = expr.trim();
  let i = 0;
  let out = "";
  const lookup = (n) => {
    if (n in consts) return consts[n];
    const parts = n.split(".");
    return consts[parts.slice(-2).join(".")] ?? consts[parts[parts.length - 1]] ?? null;
  };
  const ws = () => {
    while (i < s.length && /\s/.test(s[i])) i++;
  };
  for (; ; ) {
    ws();
    if (i >= s.length) return out;
    const pm = /^[fFrRbBuU]{0,2}(?=["'`])/.exec(s.slice(i));
    const prefix = pm ? pm[0] : "";
    const qc = s[i + prefix.length];
    let term;
    if (qc === '"' || qc === "'" || qc === "`") {
      let j = i + prefix.length + 1;
      let body = "";
      while (j < s.length && s[j] !== qc) {
        if (s[j] === "\\") {
          body += s[j + 1] ?? "";
          j += 2;
          continue;
        }
        body += s[j++];
      }
      if (j >= s.length) return null;
      i = j + 1;
      if (/f/i.test(prefix) || qc === "`") body = body.replace(/\$?\{\s*([\w.$]+)\s*\}/g, (m0, n) => lookup(n) ?? `{${n.split(".").pop()}}`);
      term = body;
    } else {
      const im = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/.exec(s.slice(i));
      if (!im) return null;
      term = lookup(im[0]);
      if (term === null) return null;
      i += im[0].length;
    }
    out += term;
    ws();
    if (s[i] === "+") {
      i++;
      continue;
    }
    return i >= s.length ? out : null;
  }
}
function listOf(v, consts) {
  let x = v.trim();
  const wrap = /^(?:arrayOf|listOf|setOf|mutableListOf)\s*\(/.exec(x);
  if (wrap) x = "{" + x.slice(wrap[0].length, x.lastIndexOf(")")) + "}";
  if (x.startsWith("{") || x.startsWith("[")) x = x.slice(1, -1);
  return splitTop(x).map((e) => evalStr(e, consts)).filter((e) => e !== null);
}
function collectConsts(texts) {
  const raw = [];
  for (const { ext, text } of texts.values()) {
    if (JVM_EXT.has(ext)) {
      const classes = [...text.matchAll(/\b(?:class|object|interface)\s+(\w+)/g)].map((m) => ({ n: m[1], i: m.index ?? 0 }));
      for (const m of text.matchAll(/(?:static\s+final\s+(?:String\s+)?|const\s+val\s+|final\s+String\s+)(\w+)\s*(?::\s*String\s*)?=\s*([^;\n]+)/g)) {
        const cls = [...classes].reverse().find((c) => c.i < (m.index ?? 0))?.n ?? "";
        raw.push([cls, m[1], m[2]]);
      }
    } else if (ext === "py") {
      for (const m of text.matchAll(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/gm)) raw.push(["", m[1], m[2]]);
      for (const m of text.matchAll(/^[ \t]*([A-Z][A-Z0-9_]*)\s*(?::[^=\n]+)?=\s*((["'])[^\n]*\3)\s*(?:#.*)?$/gm)) raw.push(["", m[1], m[2]]);
    } else if (JS_EXT.has(ext)) {
      for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)/g)) raw.push(["", m[1], m[2]]);
    }
  }
  const consts = {};
  for (let pass = 0; pass < 4; pass++) {
    for (const [cls, name, expr] of raw) {
      const v = evalStr(expr, consts);
      if (v !== null) {
        consts[name] = v;
        if (cls) consts[`${cls}.${name}`] = v;
      }
    }
  }
  return consts;
}
var CLIENT_ANNOTATIONS = /* @__PURE__ */ new Set(["RegisterRestClient", "FeignClient", "Client", "RegisterClientHeaders", "HttpExchange"]);
var AUTH_PUBLIC = /* @__PURE__ */ new Set(["UnAuthenticated", "Unauthenticated", "PermitAll", "Anonymous", "AnonymousAllowed", "NoAuth", "PublicApi"]);
var AUTH_PROTECTED = /* @__PURE__ */ new Set(["Authenticated", "RolesAllowed", "PreAuthorize", "PostAuthorize", "Secured", "AppIdAllowList", "ValidRoles", "DenyAll"]);
var PRIVILEGED_ROLE = /admin|super|root|manage|internal|staff|operator|owner/i;
function authOf(anns, consts) {
  const names = [];
  const roles = [];
  let pub = false;
  let prot = false;
  for (const a of anns) {
    if (AUTH_PUBLIC.has(a.name)) {
      pub = true;
      names.push(a.name);
      continue;
    }
    if (!AUTH_PROTECTED.has(a.name)) continue;
    prot = true;
    names.push(a.name);
    if (a.name === "PreAuthorize" || a.name === "PostAuthorize") {
      if (/permitAll\s*\(\)/.test(a.args)) {
        pub = true;
        prot = false;
      }
      for (const m of a.args.matchAll(/(?:hasRole|hasAnyRole|hasAuthority|hasAnyAuthority|hasScope|hasAnyScope)\s*\(([^)]*)\)/g)) for (const r of m[1].matchAll(/['"]([^'"]+)['"]/g)) roles.push(r[1]);
    } else if (a.name === "Secured" && /IS_AUTHENTICATED_ANONYMOUSLY/.test(a.args)) {
      pub = true;
      prot = false;
    } else for (const r of listOf(a.args.replace(/^\s*(?:value|roles)\s*=\s*/, ""), consts)) roles.push(r);
  }
  if (!pub && !prot) return null;
  return { public: pub && !prot, roles: [...new Set(roles.map((r) => r.replace(/^ROLE_/, "")))], names };
}
function scanAnnotations(text) {
  const out = [];
  const re = /@([A-Za-z_][\w.]*)/g;
  let m;
  while (m = re.exec(text)) {
    const ls = text.lastIndexOf("\n", m.index) + 1;
    const lead = text.slice(ls, m.index).trim();
    if (lead.startsWith("//") || lead.startsWith("*") || lead.startsWith("/*")) continue;
    let end = m.index + m[0].length;
    let args = "";
    const nx = /^\s*\(/.exec(text.slice(end));
    if (nx) {
      const open = end + nx[0].length - 1;
      const close = matchParen(text, open);
      if (close < 0) continue;
      args = text.slice(open + 1, close);
      end = close + 1;
      re.lastIndex = end;
    }
    out.push({ name: m[1].split(".").pop(), args, start: m.index, end });
  }
  return out;
}
function namedArgs(args) {
  const pos = [];
  const named = {};
  for (const part of splitTop(args)) {
    const m = /^([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/.exec(part);
    if (m) named[m[1]] = m[2];
    else pos.push(part);
  }
  return { pos, named };
}
var pathsOf = (args, consts) => {
  const { pos, named } = namedArgs(args);
  const v = named.value ?? named.path ?? named.uri ?? pos[0];
  return v === void 0 ? [] : listOf(v, consts);
};
function resolveJvm(rel, text, consts) {
  const anns = scanAnnotations(text);
  if (!anns.length) return [];
  const micronaut = /io\.micronaut/.test(text);
  const groups = [];
  for (const a of anns) {
    const g = groups[groups.length - 1];
    if (g && /^\s*$/.test(text.slice(g[g.length - 1].end, a.start))) g.push(a);
    else groups.push([a]);
  }
  const classes = [];
  for (const m of text.matchAll(/(?<![.\w])(?:class|interface|object)\s+(\w+)/g)) {
    let i = (m.index ?? 0) + m[0].length;
    let d = 0;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (ch === "(") d++;
      else if (ch === ")") d--;
      else if (d === 0 && (ch === "{" || ch === ";")) break;
    }
    if (text[i] !== "{") continue;
    const close = matchParen(text, i);
    classes.push({ name: m[1], start: m.index ?? 0, end: close < 0 ? text.length : close, bases: [], auth: null });
  }
  const classAt = (pos) => classes.filter((c) => c.start < pos && pos < c.end).sort((a, b) => b.start - a.start)[0];
  const methodGroups = [];
  for (const g of groups) {
    const after = text.slice(g[g.length - 1].end, g[g.length - 1].end + 220);
    const prevCh = text.slice(0, g[0].start).trimEnd().slice(-1);
    if (prevCh === "(" || prevCh === ",") continue;
    const cm = /^\s*(?:(?:public|private|protected|internal|final|abstract|open|sealed|static|data|enum)\s+)*(?:class|interface|object)\s+(\w+)/.exec(after);
    if (cm) {
      const c = classes.find((x) => x.name === cm[1] && x.start >= g[g.length - 1].end - 1 && x.start <= g[g.length - 1].end + 220);
      if (!c) continue;
      c.group = g;
      if (g.some((a) => CLIENT_ANNOTATIONS.has(a.name))) c.client = true;
      for (const a of g) {
        if (a.name === "RequestMapping" || a.name === "Path" || micronaut && a.name === "Controller") c.bases.push(...pathsOf(a.args, consts));
      }
      c.auth = authOf(g, consts);
    } else methodGroups.push({ g, cls: classAt(g[0].start) });
  }
  const out = [];
  if (/import\s+retrofit2\.http\b/.test(text)) return out;
  for (const { g, cls } of methodGroups) {
    if (cls?.client) continue;
    const verbs = [];
    let jaxPath;
    let jaxVerb;
    for (const a of g) {
      const mm = /^(Get|Post|Put|Patch|Delete)Mapping$/.exec(a.name);
      if (mm) {
        verbs.push({ m: mm[1].toUpperCase(), paths: pathsOf(a.args, consts), fw: "spring", at: a.start, consumes: consumesOf(a.args, consts) });
        continue;
      }
      if (a.name === "RequestMapping") {
        const { named } = namedArgs(a.args);
        const ms = [...(named.method ?? "").matchAll(/\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)].map((x) => x[1]);
        for (const mth of ms.length ? ms : ["GET"]) verbs.push({ m: mth, paths: pathsOf(a.args, consts), fw: "spring", at: a.start, consumes: consumesOf(a.args, consts) });
        continue;
      }
      if (/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(a.name)) {
        jaxVerb = a;
        continue;
      }
      if (a.name === "Path") {
        jaxPath = pathsOf(a.args, consts);
        continue;
      }
      if (micronaut && /^(Get|Post|Put|Patch|Delete|Head|Options)$/.test(a.name)) verbs.push({ m: a.name.toUpperCase(), paths: pathsOf(a.args, consts), fw: "micronaut", at: a.start, consumes: consumesOf(a.args, consts) });
    }
    if (jaxVerb) verbs.push({ m: jaxVerb.name, paths: jaxPath ?? [], fw: "jax-rs", at: jaxVerb.start, consumes: [] });
    if (!verbs.length) continue;
    const consumesJax = g.filter((a) => a.name === "Consumes").flatMap((a) => listOf(a.args, consts));
    const auth = authOf(g, consts) ?? cls?.auth ?? null;
    const last = g[g.length - 1];
    const sig = signatureAfter(text, last.end);
    const headers = requiredHeaders(sig, consts);
    const bases = cls?.bases.length ? cls.bases : [""];
    for (const v of verbs) {
      for (const base of bases) for (const p of v.paths.length ? v.paths : [""]) {
        const path = joinPaths(base, p) ?? null;
        if (path === null) continue;
        out.push({
          method: v.m,
          path,
          line: lineAt(text, v.at),
          framework: v.fw,
          confidence: "high",
          ...auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {},
          ...headers.length ? { requiredHeaders: headers } : {},
          ...(v.consumes.length ? v.consumes : consumesJax).length ? { consumes: v.consumes.length ? v.consumes : consumesJax } : {}
        });
      }
    }
  }
  return out;
}
var consumesOf = (args, consts) => {
  const v = namedArgs(args).named.consumes;
  return v ? listOf(v, consts) : [];
};
function signatureAfter(text, from) {
  const open = text.indexOf("(", from);
  if (open < 0) return "";
  const nextDecl = text.slice(from, open);
  if (/[;{}]/.test(nextDecl)) return "";
  const close = matchParen(text, open);
  return close < 0 ? "" : text.slice(open + 1, close);
}
function requiredHeaders(sig, consts) {
  const out = [];
  const params = splitTop(sig);
  for (const p of params) {
    const rh = /@RequestHeader(?:\s*\(([^)]*)\))?/.exec(p);
    if (rh) {
      const a = namedArgs(rh[1] ?? "");
      const name = a.named.value ?? a.named.name ?? a.pos[0];
      const n = name ? evalStr(name, consts) : /(\w+)\s*[:,)]|\s(\w+)\s*$/.exec(p)?.[1] ?? null;
      const optional = /required\s*=\s*false/.test(rh[1] ?? "") || /defaultValue/.test(rh[1] ?? "") || /\?\s*(?:=|$)/.test(p.replace(/@RequestHeader(?:\s*\([^)]*\))?/, ""));
      if (n && !optional) out.push(n);
      continue;
    }
    const hp = /@HeaderParam\s*\(\s*(?:value\s*=\s*)?["']([^"']+)["']\s*\)/.exec(p);
    if (hp && /@(NotNull|NotEmpty|NotBlank)\b/.test(p)) out.push(hp[1]);
  }
  return [...new Set(out)];
}
function resolveRelImport(files, fromRel, spec, exts) {
  if (!spec.startsWith(".")) return void 0;
  const base = posix.normalize(posix.join(posix.dirname(fromRel), spec));
  const cands = [base, ...exts.map((e) => `${base}.${e}`), ...exts.map((e) => `${base}/index.${e}`), ...exts.map((e) => `${base}/__init__.${e}`)];
  return cands.find((c) => files.has(c));
}
function prefixesFor(key, edges, intrinsic, depth = 0) {
  const own = intrinsic.get(key) ?? "";
  const file = key.slice(0, key.lastIndexOf("::"));
  const specific = edges.filter((e) => e.to === key);
  const inc = specific.length ? specific : edges.filter((e) => e.to === `${file}::*`);
  if (!inc.length || depth > 6) return [own ? cat(own) : ""];
  const out = /* @__PURE__ */ new Set();
  for (const e of inc) for (const pp of prefixesFor(e.from, edges, intrinsic, depth + 1)) out.add(cat(pp, e.replace ? e.prefix : e.prefix + "/" + own));
  return [...out];
}
function resolveJs(files, consts, edges, intrinsic, perFile, nest) {
  const STD = /^(?:app|router|server|route|routes|fastify|\w+Router|\w+Routes|\w+App|\w+Server|api|instance)$/;
  for (const [rel, { ext, text }] of files) {
    if (!JS_EXT.has(ext)) continue;
    const gp = /setGlobalPrefix\(\s*(['"`])([^'"`]*)\1/.exec(text);
    if (gp) nest.prefix = gp[2];
    const declared = /* @__PURE__ */ new Set();
    for (const m of text.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*(?:await\s+)?(?:new\s+)?(?:require\(\s*['"`][^'"`]+['"`]\s*\)\s*\.\s*|[\w$]+\.)?(Router|express|fastify|Fastify|Hono|Koa|Elysia)\s*\(([^)]*)\)/g)) {
      declared.add(m[1]);
      const pfx = /prefix\s*:\s*(['"`])([^'"`]*)\1/.exec(m[3]);
      if (pfx) intrinsic.set(`${rel}::${m[1]}`, pfx[2]);
    }
    const known = (v) => declared.has(v) || STD.test(v);
    const imp = /* @__PURE__ */ new Map();
    const exts = ["ts", "tsx", "js", "mjs", "cjs", "jsx"];
    for (const m of text.matchAll(/\b(?:const|let|var)\s+(?:(\w+)|\{([^}]*)\})\s*=\s*require\(\s*['"`]([^'"`]+)['"`]\s*\)/g)) {
      const t = resolveRelImport(files, rel, m[3], exts);
      if (!t) continue;
      if (m[1]) imp.set(m[1], t);
      else for (const n of m[2].split(",")) {
        const l = n.split(":").pop().trim();
        if (l) imp.set(l, t);
      }
    }
    for (const m of text.matchAll(/\bimport\s+(?:(\w+)\s*,?\s*)?(?:\*\s+as\s+(\w+)|\{([^}]*)\})?\s*from\s*['"`]([^'"`]+)['"`]/g)) {
      const t = resolveRelImport(files, rel, m[4], exts);
      if (!t) continue;
      if (m[1]) imp.set(m[1], t);
      if (m[2]) imp.set(m[2], t);
      if (m[3]) for (const n of m[3].split(",")) {
        const l = n.split(/\s+as\s+/).pop().trim();
        if (l) imp.set(l, t);
      }
    }
    const targetOf = (expr) => {
      const e = expr.trim();
      let m = /^require\(\s*['"`]([^'"`]+)['"`]\s*\)/.exec(e);
      if (m) {
        const t = resolveRelImport(files, rel, m[1], exts);
        return t ? `${t}::*` : void 0;
      }
      m = /^([A-Za-z_$][\w$]*)(?:\.\w+)?$/.exec(e);
      if (!m) return void 0;
      if (imp.has(m[1])) return `${imp.get(m[1])}::*`;
      return `${rel}::${m[1]}`;
    };
    for (const m of text.matchAll(/(?:\b(?:const|let|var)\s+(\w+)\s*=\s*|(export\s+default)\s+|(module\.exports)\s*=\s*)(?:express\s*\.\s*)?Router\s*\([^)]*\)/g)) {
      const owner = `${rel}::${m[1] ?? "__default"}`;
      let cur = (m.index ?? 0) + m[0].length;
      for (; ; ) {
        const nx = /^\s*\.\s*use\s*\(/.exec(text.slice(cur));
        if (!nx) break;
        const open = cur + nx[0].length - 1;
        const close = matchParen(text, open);
        if (close < 0) break;
        const args = splitTop(text.slice(open + 1, close));
        cur = close + 1;
        const p0 = args.length ? evalStr(args[0], consts) : null;
        const hasPrefix = p0 !== null && p0.startsWith("/");
        for (const a of hasPrefix ? args.slice(1) : args) {
          const to = targetOf(a);
          if (to) edges.push({ from: owner, to, prefix: hasPrefix ? p0 : "" });
        }
      }
    }
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*use\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) {
      if (!known(m[1]) || !(imp.has(m[2]) || declared.has(m[2]))) continue;
      const to = targetOf(m[2]);
      if (to) edges.push({ from: `${rel}::${m[1]}`, to, prefix: "" });
    }
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*use\s*\(/g)) {
      const open = (m.index ?? 0) + m[0].length - 1;
      const close = matchParen(text, open);
      if (close < 0) continue;
      const args = splitTop(text.slice(open + 1, close));
      if (args.length < 2) continue;
      const p = evalStr(args[0], consts);
      if (p === null || !p.startsWith("/")) continue;
      for (const a of args.slice(1)) {
        const to = targetOf(a);
        if (to) edges.push({ from: `${rel}::${m[1]}`, to, prefix: p });
      }
    }
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*register\s*\(/g)) {
      const open = (m.index ?? 0) + m[0].length - 1;
      const close = matchParen(text, open);
      if (close < 0) continue;
      const args = splitTop(text.slice(open + 1, close));
      if (args.length < 2) continue;
      const pm = /prefix\s*:\s*([^,}]+)/.exec(args[1]);
      const p = pm ? evalStr(pm[1], consts) : null;
      if (p === null) continue;
      const to = targetOf(args[0]);
      if (to) edges.push({ from: `${rel}::${m[1]}`, to, prefix: p });
    }
    const routes = [];
    for (const m of text.matchAll(/\b([A-Za-z_$][\w$]*)\s*\.\s*(get|post|put|patch|delete|head|options|all)\s*(?:<[^()\n]*>)?\s*\(\s*(['"`])(\/[^'"`\n]*)\3/g)) {
      if (!known(m[1])) continue;
      const lead = text.slice(text.lastIndexOf("\n", m.index ?? 0) + 1, m.index).trim();
      if (lead.startsWith("//") || lead.startsWith("*")) continue;
      routes.push({ v: m[1], method: m[2] === "all" ? "GET" : m[2].toUpperCase(), path: m[4], line: lineAt(text, m.index ?? 0), framework: "express/koa/fastify" });
    }
    for (const m of text.matchAll(/\b([A-Za-z_$][\w$]*)\s*\.\s*route\(\s*(['"`])(\/[^'"`\n]*)\2\s*\)/g)) {
      const end = (m.index ?? 0) + m[0].length;
      const tail = text.slice(end, end + 700).split(";")[0];
      for (const t of tail.matchAll(/(?:^|[)\s])\.\s*(get|post|put|patch|delete|all)\s*\(/g)) routes.push({ v: m[1], method: t[1] === "all" ? "GET" : t[1].toUpperCase(), path: m[3], line: lineAt(text, m.index ?? 0), framework: "express/koa/fastify" });
    }
    if (routes.length) perFile.set(rel, routes);
  }
}
function resolvePy(files, consts, edges, intrinsic, perFile) {
  const pyFiles = new Map([...files].filter(([, f]) => f.ext === "py"));
  const moduleFile = (cur, mod) => {
    if (mod.startsWith(".")) {
      const dots = /^\.+/.exec(mod)[0].length;
      const rest = mod.slice(dots).replace(/\./g, "/");
      let dir = posix.dirname(cur);
      for (let i = 1; i < dots; i++) dir = posix.dirname(dir);
      const base = rest ? posix.join(dir, rest) : dir;
      return [`${base}.py`, `${base}/__init__.py`].find((c) => pyFiles.has(c));
    }
    const p = mod.replace(/\./g, "/");
    return [...pyFiles.keys()].find((k) => k === `${p}.py` || k.endsWith(`/${p}.py`) || k === `${p}/__init__.py` || k.endsWith(`/${p}/__init__.py`));
  };
  for (const [rel, { text }] of pyFiles) {
    const declared = /* @__PURE__ */ new Set();
    for (const m of text.matchAll(/^(\w+)\s*(?::[^=\n]+)?=\s*(Blueprint|APIRouter|FastAPI|Flask|Sanic|Quart|Router)\s*\(/gm)) {
      const open = (m.index ?? 0) + m[0].length - 1;
      const close = matchParen(text, open);
      if (close < 0) continue;
      declared.add(m[1]);
      const named = namedArgs(text.slice(open + 1, close)).named;
      const pe = named.url_prefix ?? named.prefix;
      const pv = pe ? evalStr(pe, consts) : null;
      if (pv) intrinsic.set(`${rel}::${m[1]}`, pv);
    }
    const imp = /* @__PURE__ */ new Map();
    for (const m of text.matchAll(/^from\s+([.\w]+)\s+import\s+\(?([^)\n]+)\)?/gm)) {
      for (const part of m[2].split(",")) {
        const [orig, alias] = part.trim().split(/\s+as\s+/);
        if (!orig) continue;
        const sub = moduleFile(rel, `${m[1].replace(/\.$/, "")}${m[1].endsWith(".") ? "" : "."}${orig}`);
        if (sub) imp.set(alias ?? orig, { file: sub, module: true });
        else imp.set(alias ?? orig, { file: moduleFile(rel, m[1]), name: orig });
      }
    }
    for (const m of text.matchAll(/^import\s+([\w.]+)(?:\s+as\s+(\w+))?/gm)) imp.set(m[2] ?? m[1].split(".").pop(), { file: moduleFile(rel, m[1]), module: true });
    const nodeOf = (expr) => {
      const e = expr.trim();
      const dot = /^(\w+)\.(\w+)$/.exec(e);
      if (dot) {
        const i2 = imp.get(dot[1]);
        return i2?.module && i2.file ? `${i2.file}::${dot[2]}` : void 0;
      }
      if (!/^\w+$/.test(e)) return void 0;
      const i = imp.get(e);
      if (i?.file && i.name) return `${i.file}::${i.name}`;
      return `${rel}::${e}`;
    };
    for (const m of text.matchAll(/\b(\w+)\s*\.\s*(register_blueprint|include_router|mount)\s*\(/g)) {
      const open = (m.index ?? 0) + m[0].length - 1;
      const close = matchParen(text, open);
      if (close < 0) continue;
      const { pos, named } = namedArgs(text.slice(open + 1, close));
      const pe = named.url_prefix ?? named.prefix ?? (m[2] === "mount" ? pos[0] : void 0);
      const child = m[2] === "mount" ? pos[1] : pos[0];
      if (!child) continue;
      const to = nodeOf(child);
      if (!to) continue;
      edges.push({ from: `${rel}::${m[1]}`, to, prefix: (pe ? evalStr(pe, consts) : "") ?? "", replace: m[2] === "register_blueprint" && named.url_prefix !== void 0 });
    }
    const routes = [];
    for (const m of text.matchAll(/^[ \t]*@(\w+(?:\.\w+)*)\.(get|post|put|patch|delete|head|options|route)\s*\(/gm)) {
      const open = (m.index ?? 0) + m[0].length - 1;
      const close = matchParen(text, open);
      if (close < 0) continue;
      const { pos, named } = namedArgs(text.slice(open + 1, close));
      const pe = named.path ?? pos[0];
      if (pe === void 0) continue;
      const p = evalStr(pe, consts);
      if (p === null) continue;
      const v = m[1].split(".").pop();
      const node = (() => {
        const i = imp.get(v);
        return i?.file && i.name ? `${i.file}::${i.name}` : `${rel}::${v}`;
      })();
      let methods = [m[2].toUpperCase()];
      if (m[2] === "route") {
        const ms = named.methods ? [...named.methods.matchAll(/['"](\w+)['"]/g)].map((x) => x[1].toUpperCase()) : [];
        methods = ms.length ? ms : ["GET"];
      }
      for (const method of methods) routes.push({ v: node, method, path: p, line: lineAt(text, m.index ?? 0), framework: m[2] === "route" ? "flask/sanic/quart" : "fastapi/flask2" });
    }
    if (routes.length) perFile.set(rel, routes);
  }
}
var CS_VERBS = { HttpGet: "GET", HttpPost: "POST", HttpPut: "PUT", HttpPatch: "PATCH", HttpDelete: "DELETE", HttpHead: "HEAD", HttpOptions: "OPTIONS" };
function scanCsAttrs(text) {
  const out = [];
  for (let i = text.indexOf("["); i >= 0; i = text.indexOf("[", i + 1)) {
    const ls = text.lastIndexOf("\n", i) + 1;
    const lead = text.slice(ls, i).trim();
    if (lead && !lead.endsWith("]")) continue;
    if (lead.startsWith("//") || lead.startsWith("*")) continue;
    const close = matchParen(text, i);
    if (close < 0 || close - i > 2e3) continue;
    const inner = text.slice(i + 1, close);
    if (!/^\s*(?:assembly:|[A-Z][\w.]*)/.test(inner)) continue;
    for (const item of splitTop(inner)) {
      const m = /^(?:\w+:\s*)?([A-Za-z_][\w.]*)\s*(?:\(([\s\S]*)\))?\s*$/.exec(item.trim());
      if (!m) continue;
      out.push({ name: m[1].split(".").pop().replace(/Attribute$/, ""), args: m[2] ?? "", start: i, end: close + 1 });
    }
  }
  return out;
}
var csStr = (expr, consts) => {
  if (expr === void 0) return void 0;
  const t = expr.trim();
  const lit = /^@?"((?:[^"\\]|\\.)*)"$/.exec(t);
  if (lit) return lit[1];
  return evalStr(t, consts) ?? void 0;
};
var csNamed = (args, key, consts) => {
  const m = new RegExp(`(?:^|,)\\s*${key}\\s*=\\s*([^,]+?)\\s*(?:,|$)`).exec(args);
  return m ? csStr(m[1], consts) ?? m[1].split(".").pop() : void 0;
};
var csTemplate = (args, consts) => {
  if (!args.trim()) return void 0;
  const named = /(?:^|,)\s*(?:Template|template)\s*=\s*([^,]+)/.exec(args);
  if (named) return csStr(named[1], consts);
  const first = splitTop(args)[0];
  if (!first || /^\w+\s*=/.test(first)) return void 0;
  return csStr(first, consts);
};
var csNormalise = (p) => p.replace(/\{\*{1,2}(\w+)[^}]*\}/g, "{$1}").replace(/\{(\w+)(?::[^}]*)?\??\}/g, "{$1}");
function csAuth(attrs, consts) {
  const names = [];
  const roles = [];
  let pub = false;
  let prot = false;
  for (const a of attrs) {
    if (a.name === "AllowAnonymous") {
      pub = true;
      names.push("AllowAnonymous");
    } else if (a.name === "Authorize") {
      prot = true;
      names.push("Authorize");
      const r = csNamed(a.args, "Roles", consts);
      if (r) roles.push(...r.split(",").map((x) => x.trim()).filter(Boolean));
      const pol = csNamed(a.args, "Policy", consts) ?? (a.args && !/=/.test(a.args.split(",")[0]) ? csStr(a.args.split(",")[0], consts) : void 0);
      if (pol) roles.push(pol);
    }
  }
  if (!pub && !prot) return null;
  return { public: pub, roles: [...new Set(roles)], names };
}
function csHeaders(sig, consts) {
  const out = [];
  for (const p of splitTop(sig)) {
    const m = /\[\s*FromHeader\s*(?:\(([^)]*)\))?\s*\]\s*([\w<>?.]+)\s+(\w+)\s*(=[^,]*)?$/.exec(p.trim());
    if (!m) continue;
    if (m[2].endsWith("?") || m[4]) continue;
    out.push(m[1] && csNamed(m[1], "Name", consts) || m[3]);
  }
  return out;
}
function resolveCs(rel, text, consts) {
  const out = [];
  const attrs = scanCsAttrs(text);
  const groups = [];
  for (const a of attrs) {
    const g = groups[groups.length - 1];
    if (g && (g[g.length - 1].end === a.end || /^\s*$/.test(text.slice(g[g.length - 1].end, a.start)))) g.push(a);
    else groups.push([a]);
  }
  const classes = [];
  for (const m of text.matchAll(/(?<![.\w])class\s+(\w+)/g)) {
    const idx = m.index ?? 0;
    const open = text.indexOf("{", idx);
    if (open < 0) continue;
    const head2 = text.slice(idx, open);
    if (/[;]/.test(head2)) continue;
    const close = matchParen(text, open);
    const g = groups.find((x) => /^\s*(?:(?:public|internal|private|protected|abstract|sealed|partial|static)\s+)*$/.test(text.slice(x[x.length - 1].end, idx)));
    classes.push({ name: m[1], start: idx, end: close < 0 ? text.length : close, attrs: g ?? [], head: head2 });
  }
  const classAt = (pos) => classes.filter((c) => c.start < pos && pos < c.end).sort((a, b) => b.start - a.start)[0];
  const handled = /* @__PURE__ */ new Set();
  for (const g of groups) {
    const last = g[g.length - 1];
    const after = text.slice(last.end, last.end + 500);
    if (/^\s*(?:(?:public|internal|private|protected|abstract|sealed|partial|static)\s+)*class\s/.test(after)) continue;
    const cls = classAt(g[0].start);
    if (!cls) continue;
    const mm = /^\s*(?:\/\/[^\n]*\n\s*)*(?:(?:public|protected|internal|private|static|virtual|override|async|new|sealed|abstract)\s+)*[\w<>,.?\[\]\s]+?\s+(\w+)\s*(?:<[^>]*>)?\s*\(/.exec(after);
    if (!mm) continue;
    const handledKey = `${cls.name}.${mm[1]}`;
    handled.add(handledKey);
    if (g.some((a) => a.name === "NonAction")) continue;
    const verbs = [];
    const routeTpl = g.filter((a) => a.name === "Route").map((a) => csTemplate(a.args, consts));
    for (const a of g) {
      if (CS_VERBS[a.name]) verbs.push({ m: CS_VERBS[a.name], tpl: csTemplate(a.args, consts) });
      else if (a.name === "AcceptVerbs") for (const v of a.args.matchAll(/"(\w+)"/g)) verbs.push({ m: v[1].toUpperCase(), tpl: void 0 });
    }
    if (!verbs.length && !routeTpl.length) continue;
    if (!verbs.length) verbs.push({ m: "GET" });
    const action = mm[1];
    const ctrl = cls.name.replace(/Controller$/, "");
    const classAttrs = cls.attrs;
    const classRoutes = classAttrs.filter((a) => a.name === "Route").map((a) => csTemplate(a.args, consts) ?? "");
    const isApi = classAttrs.some((a) => a.name === "ApiController");
    const area = classAttrs.find((a) => a.name === "Area");
    const areaName = area ? csStr(area.args, consts) ?? "" : "";
    const sigStart = text.indexOf("(", last.end + mm[0].lastIndexOf(action));
    const sigEnd = sigStart < 0 ? -1 : matchParen(text, sigStart);
    const sig = sigEnd > sigStart ? text.slice(sigStart + 1, sigEnd) : "";
    const sub = (p) => p.replace(/\[controller\]/gi, ctrl.toLowerCase()).replace(/\[action\]/gi, action.toLowerCase()).replace(/\[area\]/gi, areaName.toLowerCase());
    const auth = csAuth(g, consts) ?? csAuth(classAttrs, consts);
    const headers = csHeaders(sig, consts);
    const consumes = [...g, ...classAttrs].filter((a) => a.name === "Consumes").flatMap((a) => [...a.args.matchAll(/"([^"]+)"/g)].map((x) => x[1])).slice(0, 3);
    const hasIdParam = /\b(?:int|long|Guid|string|int\?|long\?)\s+id\b/i.test(sig);
    for (const v of verbs) {
      let emit2 = function(raw) {
        return {
          method: v.m,
          path: csNormalise(raw || "/"),
          line: lineAt(text, last.start),
          framework: "aspnet",
          confidence: "high",
          ...auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {},
          ...headers.length ? { requiredHeaders: headers } : {},
          ...consumes.length ? { consumes } : {}
        };
      };
      var emit = emit2;
      const tpls = v.tpl !== void 0 ? [v.tpl] : routeTpl.length ? routeTpl : [void 0];
      for (const t of tpls) {
        let path = null;
        if (t !== void 0 && /^(?:~\/|\/)/.test(t)) path = cat(sub(t.replace(/^~?\//, "")));
        else if (classRoutes.length) {
          for (const cr of classRoutes) {
            const cp = cat(sub(cr.replace(/^~?\//, "")), t === void 0 ? void 0 : sub(t));
            path = cp;
            out.push(emit2(cp));
          }
          continue;
        } else if (t !== void 0) path = cat(sub(t));
        else if (!isApi) path = cat(areaName.toLowerCase(), ctrl.toLowerCase(), action.toLowerCase()) + (hasIdParam ? "/{id}" : "");
        if (path === null) continue;
        out.push(emit2(path));
      }
    }
  }
  for (const cls of classes) {
    if (!/Controller$/.test(cls.name) && !/:\s*[\w.]*Controller(?:Base)?\b/.test(cls.head)) continue;
    if (cls.attrs.some((a) => a.name === "ApiController" || a.name === "Route")) continue;
    const ctrl = cls.name.replace(/Controller$/, "").toLowerCase();
    const body = text.slice(cls.start, cls.end);
    for (const m of body.matchAll(/\bpublic\s+(?:virtual\s+|override\s+)?(?:async\s+)?(?:Task<)?(?:I?ActionResult(?:<[^>]*>)?|[A-Za-z]*Result)>?\s+(\w+)\s*\(([^)]*)\)/g)) {
      if (handled.has(`${cls.name}.${m[1]}`)) continue;
      const action = m[1].toLowerCase();
      const hasId = /\b(?:int|long|Guid|string)\??\s+id\b/i.test(m[2]);
      const auth = csAuth(cls.attrs, consts);
      const line = lineAt(text, cls.start + (m.index ?? 0));
      const base = { method: "GET", line, framework: "aspnet", confidence: "medium", ...auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {} };
      out.push({ ...base, path: `/${ctrl}/${action}${hasId ? "/{id}" : ""}` });
      if (action === "index") out.push({ ...base, path: hasId ? `/${ctrl}/{id}` : `/${ctrl}` });
    }
  }
  const groupsMap = /* @__PURE__ */ new Map();
  for (const m of text.matchAll(/\b(\w+)\s*=\s*[\w.]+\.MapGroup\(\s*"([^"]*)"\s*\)([^;]*);/g)) groupsMap.set(m[1], { prefix: m[2], auth: csTailAuth(m[3], consts) });
  for (const m of text.matchAll(/\b([\w.]+?)\.Map(Get|Post|Put|Patch|Delete)\(\s*"([^"]*)"/g)) {
    const idx = m.index ?? 0;
    const open = text.indexOf("(", idx + m[1].length);
    const close = matchParen(text, open);
    const tail = close < 0 ? "" : text.slice(close + 1, close + 400).split(";")[0] ?? "";
    const recv = m[1].split(".").pop();
    const grp = groupsMap.get(recv);
    const auth = csTailAuth(tail, consts) ?? grp?.auth ?? null;
    out.push({
      method: m[2].toUpperCase(),
      path: csNormalise(cat(grp?.prefix, m[3]) || "/"),
      line: lineAt(text, idx),
      framework: "aspnet-minimal",
      confidence: "high",
      ...auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}
    });
  }
  void rel;
  return out;
}
function csTailAuth(tail, consts) {
  if (/\.AllowAnonymous\s*\(\)/.test(tail)) return { public: true, roles: [], names: ["AllowAnonymous"] };
  const m = /\.RequireAuthorization\s*\(([^)]*)\)/.exec(tail);
  if (!m) return null;
  const roles = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  void consts;
  return { public: false, roles, names: ["RequireAuthorization"] };
}
function resolveRazor(texts, consts) {
  const out = /* @__PURE__ */ new Map();
  for (const [rel, { ext, text }] of texts) {
    if (ext !== "cshtml") continue;
    const pm = /(?:^|\/)Pages\/(.+)\.cshtml$/.exec(rel);
    if (!pm) continue;
    const base = pm[1];
    if (base.split("/").some((x) => x.startsWith("_")) || /^Shared\//.test(base)) continue;
    const head2 = /^\s*@page\b(?:\s+"([^"]*)")?/m.exec(text.slice(0, 4e3));
    if (!head2) continue;
    const area = /(?:^|\/)Areas\/([^/]+)\/Pages\//.exec(rel)?.[1];
    let path = "/" + (area ? area + "/" : "") + base.replace(/(^|\/)Index$/i, "");
    const tpl = head2[1];
    if (tpl !== void 0) path = /^\//.test(tpl) ? tpl : cat(path, tpl);
    path = csNormalise(path || "/");
    const cb = texts.get(rel + ".cs")?.text ?? "";
    const methods = ["GET"];
    if (/\bOnPost\w*\s*\(/.test(cb + text)) methods.push("POST");
    const attrs = [];
    for (const m of text.matchAll(/@attribute\s+\[\s*(\w+)\s*(?:\(([^)]*)\))?\s*\]/g)) attrs.push({ name: m[1].replace(/Attribute$/, ""), args: m[2] ?? "", start: 0, end: 0 });
    if (cb) {
      const ci = cb.search(/\bclass\s+\w+/);
      for (const a of scanCsAttrs(cb)) if (ci < 0 || a.start < ci) attrs.push(a);
    }
    const auth = csAuth(attrs, consts);
    out.set(rel, methods.map((method) => ({
      method,
      path,
      line: 1,
      framework: "razor-pages",
      confidence: "high",
      ...auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}
    })));
  }
  return out;
}
var AUTH_MW = /^(?:auth(?:[.:]\w+)*|jwt(?:[.:]\w+)*|sanctum|passport|verified|signed|can|role|roles|permission|permissions|admin|oauth|api\.auth|auth0|token|bearer|api_auth|scope|scopes)(?::.*)?$/i;
var singular = (w) => /ies$/i.test(w) ? w.replace(/ies$/i, "y") : /(?:ses|xes|ches|shes|zes)$/i.test(w) ? w.replace(/es$/i, "") : /s$/i.test(w) && !/ss$/i.test(w) ? w.replace(/s$/i, "") : w;
var phpStrings = (s) => [...s.matchAll(/(['"])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);
function phpChain(text, from) {
  const calls = [];
  let i = from;
  for (; ; ) {
    const m = /^\s*(?:::|->)\s*(\w+)\s*\(/.exec(text.slice(i));
    if (!m) break;
    const open = i + m[0].length - 1;
    const close = matchParen(text, open);
    if (close < 0) break;
    calls.push({ name: m[1], args: text.slice(open + 1, close), argsStart: open + 1, end: close + 1 });
    i = close + 1;
  }
  return { calls, end: i };
}
var phpArrayKey = (arr, key) => {
  const m = new RegExp(`['"]${key}['"]\\s*=>\\s*(\\[[^\\]]*\\]|['"][^'"]*['"])`).exec(arr);
  return m ? m[1] : void 0;
};
var mwList = (raw) => raw ? phpStrings(raw) : [];
function resolvePhp(rel, text) {
  if (!/\bRoute\s*::/.test(text)) return [];
  const out = [];
  const apiFile = /(?:^|\/)routes\/api\.php$/.test(rel);
  const authOfMw = (mw) => {
    const names = [];
    const roles = [];
    let pub = false;
    for (const raw of mw) {
      for (const one of raw.split("|").flatMap((x) => x.includes(":") ? [x] : [x])) {
        if (/^guest\b/.test(one)) {
          pub = true;
          names.push("guest");
          continue;
        }
        if (!AUTH_MW.test(one)) continue;
        const [name, arg] = one.split(":");
        names.push(name);
        if (arg) {
          for (const r of arg.split(/[,|]/)) if (r.trim()) roles.push(r.trim());
        }
      }
    }
    if (!names.length) return null;
    return { public: pub && !names.some((n) => n !== "guest"), roles: [...new Set(roles)], names: [...new Set(names)] };
  };
  const finish = (method, uri, ctx, mw, idx) => {
    let path = cat(ctx.prefix, uri) || "/";
    if (apiFile && !/^\/api(?:\/|$)/.test(path)) path = cat("api", path);
    const auth = authOfMw([...ctx.mw, ...mw]);
    out.push({
      method,
      path: path.replace(/\{(\w+)\?\}/g, "{$1}").replace(/\{(\w+):[^}]+\}/g, "{$1}"),
      line: lineAt(text, idx),
      framework: "laravel",
      confidence: "high",
      ...auth ? { public: auth.public, restricted: !auth.public && auth.roles.some((r) => PRIVILEGED_ROLE.test(r)), roles: auth.roles, authAnnotations: auth.names } : {}
    });
  };
  const RESOURCE = ["index", "create", "store", "show", "edit", "update", "destroy"];
  const process2 = (body, base, ctx0) => {
    const re = /\bRoute\s*::/g;
    let m;
    while (m = re.exec(body)) {
      const startIdx = m.index;
      const chain = phpChain(body, m.index + "Route".length);
      if (!chain.calls.length) continue;
      re.lastIndex = chain.end;
      let ctx = { ...ctx0, mw: [...ctx0.mw] };
      const before = [];
      let term;
      const after = [];
      for (const c of chain.calls) {
        if (term) after.push(c);
        else if (/^(get|post|put|patch|delete|options|any|match|resource|apiResource|group|view|redirect|permanentRedirect|fallback)$/.test(c.name)) term = c;
        else before.push(c);
      }
      for (const c of [...before, ...term?.name === "group" ? [] : []]) {
        if (c.name === "prefix") ctx.prefix = cat(ctx.prefix, phpStrings(c.args)[0]);
        else if (c.name === "middleware") ctx.mw.push(...phpStrings(c.args));
      }
      if (!term) continue;
      const afterMw = after.filter((c) => c.name === "middleware").flatMap((c) => phpStrings(c.args));
      if (term.name === "group") {
        const attrs = term.args.trimStart().startsWith("[") ? term.args.slice(0, term.args.indexOf("]") + 1) : "";
        const pf = phpArrayKey(attrs, "prefix");
        if (pf) ctx.prefix = cat(ctx.prefix, phpStrings(pf)[0]);
        const mwv = phpArrayKey(attrs, "middleware");
        if (mwv) ctx.mw.push(...mwList(mwv));
        const fm = /\bfunction\s*\([^)]*\)\s*(?:use\s*\([^)]*\)\s*)?\{/.exec(term.args);
        if (fm) {
          const open = term.argsStart + fm.index + fm[0].length - 1;
          const close = matchParen(body, open);
          if (close > open) {
            process2(body.slice(open + 1, close), base + open + 1, ctx);
            re.lastIndex = Math.max(re.lastIndex, close + 1);
          }
        }
        continue;
      }
      const pos = base + startIdx;
      const args = splitTop(term.args);
      if (term.name === "match") {
        const verbs = phpStrings(args[0] ?? "");
        const uri = phpStrings(args[1] ?? "")[0];
        if (uri === void 0) continue;
        for (const v of verbs) finish(v.toUpperCase(), uri, ctx, afterMw, pos);
      } else if (term.name === "resource" || term.name === "apiResource") {
        const name = phpStrings(args[0] ?? "")[0];
        if (!name) continue;
        const segs = name.split(/[./]/).filter(Boolean);
        const last = segs[segs.length - 1];
        const uriBase = segs.map((sg, i) => i < segs.length - 1 ? `${sg}/{${singular(sg)}}` : sg).join("/").replace(/\/\{[^}]+\}(?=\/\{)/g, "");
        const param = singular(last.replace(/[{}]/g, ""));
        const tail = [args[2] ?? "", ...after.map((c) => c.args)].join(" ");
        const only = /['"]only['"]\s*=>\s*\[([^\]]*)\]/.exec(tail)?.[1] ?? after.find((c) => c.name === "only")?.args;
        const except = /['"]except['"]\s*=>\s*\[([^\]]*)\]/.exec(tail)?.[1] ?? after.find((c) => c.name === "except")?.args;
        let actions = term.name === "apiResource" ? RESOURCE.filter((a) => a !== "create" && a !== "edit") : RESOURCE;
        if (only) {
          const o = phpStrings(only);
          actions = actions.filter((a) => o.includes(a));
        }
        if (except) {
          const e = phpStrings(except);
          actions = actions.filter((a) => !e.includes(a));
        }
        const R = { index: [["GET"], ""], create: [["GET"], "/create"], store: [["POST"], ""], show: [["GET"], `/{${param}}`], edit: [["GET"], `/{${param}}/edit`], update: [["PUT", "PATCH"], `/{${param}}`], destroy: [["DELETE"], `/{${param}}`] };
        const root = name.includes("{") ? name.replace(/^\/+|\/+$/g, "") : uriBase;
        for (const a of actions) for (const v of R[a][0]) finish(v, root + R[a][1], ctx, afterMw, pos);
      } else if (term.name === "fallback") {
        continue;
      } else {
        const uri = phpStrings(args[0] ?? "")[0];
        if (uri === void 0) continue;
        const verbs = term.name === "any" ? ["GET", "POST"] : term.name === "view" || term.name.endsWith("edirect") ? ["GET"] : [term.name.toUpperCase()];
        for (const v of verbs) finish(v, uri, ctx, afterMw, pos);
      }
    }
  };
  process2(text, 0, { prefix: "", mw: [] });
  return out;
}
var GO_VERB = "GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Get|Post|Put|Patch|Delete|Head|Options";
function resolveGoFiles(texts) {
  const goFiles = [...texts].filter(([, v]) => v.ext === "go" && /\.Group\(|\bRouterGroup\b|echo\.Group|fiber\.Router/.test(v.text));
  const out = /* @__PURE__ */ new Map();
  if (!goFiles.length) return out;
  const groups = /* @__PURE__ */ new Map();
  const fnParams = /* @__PURE__ */ new Map();
  for (const [rel, { text }] of goFiles) {
    for (const m of text.matchAll(/\b(\w+)\s*:?=\s*(\w+)\.Group\(\s*"([^"]*)"\s*((?:,(?:[^()]|\((?:[^()]|\([^()]*\))*\))*)?)\)/g)) {
      groups.set(`${rel}::${m[1]}`, { file: rel, parent: `${rel}::${m[2]}`, prefix: m[3], hasMw: m[4].trim().length > 1 });
    }
    for (const m of text.matchAll(/\bfunc\s+(\w+)\s*\(([^)]*)\)/g)) {
      const ps = [...m[2].matchAll(/(\w+)\s+\*?(?:gin\.RouterGroup|gin\.IRouter|gin\.IRoutes|echo\.Group|fiber\.Router|chi\.Router)/g)].map((x) => x[1]);
      if (ps.length) fnParams.set(m[1], { file: rel, params: ps });
    }
  }
  for (const [fn, info] of fnParams) {
    for (const [rel, { text }] of goFiles) {
      for (const m of text.matchAll(new RegExp(`\\b${fn}\\(\\s*(\\w+)`, "g"))) {
        if (new RegExp(`func\\s+${fn}\\b`).test(text.slice(Math.max(0, (m.index ?? 0) - 6), (m.index ?? 0) + fn.length + 8))) continue;
        const target = groups.has(`${rel}::${m[1]}`) ? `${rel}::${m[1]}` : `${rel}::${m[1]}`;
        if (!groups.has(`${info.file}::${info.params[0]}`)) groups.set(`${info.file}::${info.params[0]}`, { file: info.file, parent: target, prefix: "", hasMw: false });
      }
    }
  }
  const prefixOf = (key, depth = 0) => {
    const g = groups.get(key);
    if (!g || depth > 8) return { prefix: "", mw: false };
    const up = g.parent ? prefixOf(g.parent, depth + 1) : { prefix: "", mw: false };
    return { prefix: cat(up.prefix, g.prefix), mw: up.mw || g.hasMw };
  };
  for (const [rel, { text }] of goFiles) {
    const list = [];
    for (const m of text.matchAll(new RegExp(`\\b(\\w+)\\.(${GO_VERB})\\(\\s*"([^"]*)"`, "g"))) {
      if (/^(?:http|client|resty|req|rest|cache|redis|db|c|ctx|viper|os)$/.test(m[1])) continue;
      const known = groups.has(`${rel}::${m[1]}`);
      const { prefix, mw } = known ? prefixOf(`${rel}::${m[1]}`) : { prefix: "", mw: false };
      let path = cat(prefix, m[3]) || "/";
      if (!path.startsWith("/")) path = "/" + path;
      path = path.replace(/:(\w+)/g, "{$1}").replace(/\*(\w*)/g, (_x, n) => `{${n || "path"}}`);
      const line = lineAt(text, m.index ?? 0);
      const lineText2 = text.split("\n")[line - 1] ?? "";
      const inlineMw = /\.(?:GET|POST|PUT|PATCH|DELETE|Get|Post|Put|Patch|Delete)\(\s*"[^"]*"\s*,\s*[\w.]*(?:Auth|JWT|Jwt|Guard|Protected|Login|Token)[\w.]*\s*[,(]/.test(lineText2);
      list.push({ method: m[2].toUpperCase(), path, line, framework: "go-http", confidence: known || m[3].startsWith("/") ? "high" : "medium", ...mw || inlineMw ? { public: false, roles: [], authAnnotations: ["middleware"] } : {} });
    }
    if (list.length) out.set(rel, list);
  }
  return out;
}
function resolveRoutes(files) {
  const texts = /* @__PURE__ */ new Map();
  for (const f of files) {
    if (!JS_EXT.has(f.ext) && !JVM_EXT.has(f.ext) && f.ext !== "py" && f.ext !== "cs" && f.ext !== "cshtml" && f.ext !== "php" && f.ext !== "go") continue;
    if (f.size > 15e5) continue;
    try {
      const text = readFileSync2(f.abs, "utf8");
      if (!text.slice(0, 1e3).includes("\0")) texts.set(f.rel, { ext: f.ext, text });
    } catch {
    }
  }
  const consts = collectConsts(texts);
  const byFile = /* @__PURE__ */ new Map();
  const skip = /* @__PURE__ */ new Map();
  const mark = (rel, fw) => {
    const s = skip.get(rel) ?? /* @__PURE__ */ new Set();
    fw.forEach((x) => s.add(x));
    skip.set(rel, s);
  };
  for (const [rel, { ext, text }] of texts) {
    if (!JVM_EXT.has(ext)) continue;
    const r = resolveJvm(rel, text, consts);
    if (r.length) {
      byFile.set(rel, r);
      mark(rel, ["spring", "jax-rs"]);
    } else if (/@(?:RegisterRestClient|FeignClient|Client|HttpExchange)\b|import\s+retrofit2\.http/.test(text)) mark(rel, ["spring", "jax-rs", "micronaut"]);
  }
  for (const [rel, { ext, text }] of texts) {
    if (ext !== "cs") continue;
    const r = resolveCs(rel, text, consts);
    if (r.length) {
      byFile.set(rel, r);
      mark(rel, ["aspnet", "aspnet-minimal"]);
    }
  }
  for (const [rel, { ext, text }] of texts) {
    if (ext !== "php") continue;
    const r = resolvePhp(rel, text);
    if (r.length) {
      byFile.set(rel, r);
      mark(rel, ["laravel"]);
    }
  }
  for (const [rel, list] of resolveGoFiles(texts)) {
    byFile.set(rel, list);
    mark(rel, ["go-http"]);
  }
  for (const [rel, list] of resolveRazor(texts, consts)) byFile.set(rel, list);
  const edges = [];
  const intrinsic = /* @__PURE__ */ new Map();
  const nest = { prefix: "" };
  const jsRoutes = /* @__PURE__ */ new Map();
  const pyRoutes = /* @__PURE__ */ new Map();
  resolveJs(texts, consts, edges, intrinsic, jsRoutes, nest);
  resolvePy(texts, consts, edges, intrinsic, pyRoutes);
  const emit = (rel, list, jsStyle) => {
    const out = byFile.get(rel) ?? [];
    for (const r of list) {
      const key = jsStyle ? `${rel}::${r.v}` : r.v;
      for (const pre of prefixesFor(key, edges, intrinsic)) {
        const path = joinPaths(pre, r.path) ?? null;
        if (path === null) continue;
        out.push({ method: r.method, path, line: r.line, framework: r.framework, confidence: "medium" });
      }
    }
    if (out.length) {
      byFile.set(rel, out);
      mark(rel, [...new Set(list.map((x) => x.framework))]);
    }
  };
  for (const [rel, list] of jsRoutes) emit(rel, list, true);
  for (const [rel, list] of pyRoutes) emit(rel, list, false);
  return { byFile, skip, nestGlobalPrefix: nest.prefix };
}

// src/discover/code.ts
function compileCustomRules(def) {
  return def.rules.map((r, i) => {
    const re = new RegExp(r.pattern, (r.flags ?? "").replace(/[gy]/g, "") + "g" + (r.flags?.includes("m") ? "" : "m"));
    return {
      framework: r.framework ?? `custom-${i + 1}`,
      exts: r.extensions?.map((e) => e.toLowerCase().replace(/^\./, "")),
      files: r.files ? new RegExp(r.files) : void 0,
      re,
      confidence: r.confidence ?? "medium",
      map: (g) => g.path === void 0 ? [] : [{ method: (g.method ?? r.method ?? "GET").toUpperCase(), path: g.path }]
    };
  });
}
var isCommentLine = (line) => {
  const t = line.trimStart();
  return t.startsWith("//") || t.startsWith("/*") || t.startsWith("*") || t.startsWith("--") || t.startsWith("<!--") || t.startsWith("#") && !t.startsWith("#[");
};
var looksBinary = (s) => s.slice(0, 1e3).includes("\0");
var FS_PREFIX = /^\/(?:usr|etc|var|tmp|home|opt|dev|proc|bin|lib|mnt|Users|sys|run|srv)\b/;
var FILE_SUFFIX = /\.(?:js|ts|py|json|html?|css|png|jpe?g|gif|svg|md|txt|ya?ml|xml|log|sock|so|dll|exe|jar|map|ico|woff2?|csv)$/i;
var HEUR_VERB = /\b(get|post|put|patch|delete|route|mapping|handle|handler|endpoint|router|controller|request)\b/i;
var HEUR_PATH = /["'`](\/[A-Za-z0-9_\-./{}:<>*[\]$]{1,120})["'`]/g;
var lineOf2 = (text, index) => {
  let n = 1;
  for (let i = text.indexOf("\n"); i !== -1 && i < index; i = text.indexOf("\n", i + 1)) n++;
  return n;
};
function scanCode(files, opts) {
  const rules = [...RULES, ...opts.extraRules ?? []];
  const found = /* @__PURE__ */ new Map();
  const heur = /* @__PURE__ */ new Map();
  const frameworks = {};
  const hints = /* @__PURE__ */ new Set();
  let scanned = 0;
  const resolved = resolveRoutes(files);
  for (const f of files) {
    const skipFw = resolved.skip.get(f.rel);
    const applicable = rules.filter((r) => !skipFw?.has(r.framework) && (r.exts && r.exts.includes(f.ext) || r.files && r.files.test(f.name)));
    const hintRules = HINTS.filter((h) => h.exts && h.exts.includes(f.ext) || h.files && h.files.test(f.name));
    const candidate = applicable.length || hintRules.length || CODE_EXTS.has(f.ext) || resolved.byFile.has(f.rel);
    if (!candidate || CODE_EXTS.has(f.ext) && f.size > 15e5) continue;
    let text;
    try {
      text = readFileSync3(f.abs, "utf8");
    } catch {
      continue;
    }
    if (looksBinary(text)) continue;
    scanned++;
    const events = [];
    for (const rule of applicable) {
      rule.re.lastIndex = 0;
      let m;
      while (m = rule.re.exec(text)) {
        if (m[0].length === 0) {
          rule.re.lastIndex++;
          continue;
        }
        const ls = text.lastIndexOf("\n", m.index) + 1;
        if (isCommentLine(text.slice(ls, text.indexOf("\n", m.index) === -1 ? void 0 : text.indexOf("\n", m.index)))) continue;
        const emits = rule.map(m.groups ?? {}, { text, start: m.index, end: m.index + m[0].length });
        if (emits.length) events.push({ idx: m.index, rule, emits });
      }
    }
    events.sort((a, b) => a.idx - b.idx);
    const prefix = {};
    for (const ev of events) {
      for (const e of ev.emits) {
        if ("prefix" in e) {
          prefix[ev.rule.framework.split("/")[0]] = e.prefix;
          continue;
        }
        const pre = prefix[ev.rule.framework.split("/")[0]] ?? "";
        const path = joinPaths(pre, e.path) ?? null;
        if (path === null) continue;
        const key = `${e.method} ${path}|${f.rel}`;
        if (found.has(key)) continue;
        const line = lineOf2(text, ev.idx);
        frameworks[ev.rule.framework] = (frameworks[ev.rule.framework] ?? 0) + 1;
        found.set(key, {
          method: e.method,
          path,
          requestPath: path.replace(/\{[^}]+\}/g, "1"),
          public: false,
          scopes: [],
          sources: ["code"],
          refs: [{ source: "code", file: f.rel, line, framework: ev.rule.framework, confidence: ev.rule.confidence }],
          location: { file: f.rel, line },
          confidence: ev.rule.confidence
        });
      }
    }
    for (const r of resolved.byFile.get(f.rel) ?? []) {
      const key = `${r.method} ${r.path}|${f.rel}`;
      if (found.has(key)) continue;
      frameworks[r.framework] = (frameworks[r.framework] ?? 0) + 1;
      found.set(key, {
        method: r.method,
        path: r.path,
        requestPath: r.path.replace(/\{[^}]+\}/g, "1"),
        public: r.public ?? false,
        restricted: r.restricted || void 0,
        scopes: [],
        sources: ["code"],
        refs: [{ source: "code", file: f.rel, line: r.line, framework: r.framework, confidence: r.confidence }],
        location: { file: f.rel, line: r.line },
        confidence: r.confidence,
        ...r.roles?.length ? { roles: r.roles } : {},
        ...r.authAnnotations?.length ? { authAnnotations: r.authAnnotations } : {},
        ...r.requiredHeaders?.length ? { requiredHeaders: r.requiredHeaders } : {},
        ...r.consumes?.length ? { consumes: r.consumes } : {}
      });
    }
    for (const h of hintRules) {
      h.re.lastIndex = 0;
      let m;
      while (m = h.re.exec(text)) {
        if (m[0].length === 0) {
          h.re.lastIndex++;
          continue;
        }
        hints.add(`${h.note(m)} [${f.rel}]`);
        if (hints.size > 25) break;
      }
    }
    if (CODE_EXTS.has(f.ext)) {
      const hr = endpointsFromHandRolled(f, text);
      for (const e of hr.found) {
        const key = `${e.method} ${e.path}|${f.rel}`;
        if (found.has(key)) continue;
        frameworks["hand-rolled router"] = (frameworks["hand-rolled router"] ?? 0) + 1;
        found.set(key, e);
      }
      if (hr.guessedMethod) hints.add(`${hr.guessedMethod} hand-rolled route(s) name no HTTP method in their condition, so GET is assumed; correct them with --endpoints if they are not GET [${f.rel}]`);
      for (const e of hr.candidates) {
        const key = `${e.method} ${e.path}`;
        if (!heur.has(key)) heur.set(key, { ...e, sources: ["heuristic"], refs: (e.refs ?? []).map((r) => ({ ...r, source: "heuristic" })) });
      }
      const lines2 = text.split("\n");
      lines2.forEach((line, i) => {
        if (isCommentLine(line) || !HEUR_VERB.test(line)) return;
        for (const m of line.matchAll(HEUR_PATH)) {
          if (FS_PREFIX.test(m[1]) || FILE_SUFFIX.test(m[1])) continue;
          const path = normalizePath(m[1]);
          if (!path || path === "/") continue;
          const verb = /\b(get|post|put|patch|delete)\b/i.exec(line)?.[1] ?? "GET";
          const key = `${verb.toUpperCase()} ${path}`;
          if (heur.has(key)) continue;
          heur.set(key, {
            method: verb.toUpperCase(),
            path,
            requestPath: path.replace(/\{[^}]+\}/g, "1"),
            public: false,
            scopes: [],
            sources: ["heuristic"],
            refs: [{ source: "heuristic", file: f.rel, line: i + 1, confidence: "low" }],
            location: { file: f.rel, line: i + 1 },
            confidence: "low"
          });
        }
      });
    }
  }
  return { endpoints: [...found.values()], heuristic: [...heur.values()], frameworks, hints: [...hints], scanned };
}

// src/discover/merge.ts
var isCodeOnly = (e) => (e.sources ?? []).every((s) => s === "code" || s === "heuristic");
function absorb(into, e) {
  if (e.sources?.includes("spec") && !into.sources?.includes("spec")) into.requestPath = e.requestPath;
  into.sources = [.../* @__PURE__ */ new Set([...into.sources ?? [], ...e.sources ?? []])];
  const refs = [...into.refs ?? []];
  for (const r of e.refs ?? []) if (!refs.some((x) => x.file === r.file && x.line === r.line && x.source === r.source)) refs.push(r);
  into.refs = refs;
  into.scopes = [.../* @__PURE__ */ new Set([...into.scopes, ...e.scopes])];
  into.public = into.public || e.public;
  into.restricted = into.restricted || e.restricted;
  into.requestBody = into.requestBody ?? e.requestBody;
  into.roles = into.roles ?? e.roles;
  into.authAnnotations = into.authAnnotations ?? e.authAnnotations;
  if (e.guard && !into.guard) into.guard = e.guard;
  into.requiredQuery = [.../* @__PURE__ */ new Set([...into.requiredQuery ?? [], ...e.requiredQuery ?? []])];
  if (!into.requiredQuery.length) delete into.requiredQuery;
  into.requiredHeaders = [.../* @__PURE__ */ new Set([...into.requiredHeaders ?? [], ...e.requiredHeaders ?? []])];
  if (!into.requiredHeaders.length) delete into.requiredHeaders;
  into.consumes = into.consumes ?? e.consumes;
  if (e.sources?.includes("spec") && !into.sources?.includes("spec")) into.requestPath = e.requestPath;
  const code = refs.find((r) => r.source === "code");
  const best = code ?? refs[0];
  if (best) into.location = { file: best.file, line: best.line };
  if (into.confidence !== "high" && e.confidence === "high") into.confidence = "high";
}
function mergeEndpoints(list) {
  const out = [];
  const index = /* @__PURE__ */ new Map();
  const concrete = [];
  for (const e of list) {
    if (e.owned) {
      concrete.push(e);
      continue;
    }
    const key = `${e.method} ${compareKey(e.path)}`;
    const hit = index.get(key);
    if (hit) {
      absorb(hit, e);
      continue;
    }
    const copy = { ...e, sources: [...e.sources ?? ["list"]], refs: [...e.refs ?? []], scopes: [...e.scopes] };
    index.set(key, copy);
    out.push(copy);
  }
  const specLike = out.filter((e) => !isCodeOnly(e));
  for (const c of out.filter(isCodeOnly)) {
    const cand = specLike.find((s) => s.method === c.method && isSuffixOf(c.path, s.path));
    if (cand) c.relativeTo = cand.path;
  }
  return [...out, ...concrete];
}

// src/discover/models.ts
import { readFileSync as readFileSync4 } from "node:fs";
var MODEL_EXTS = /* @__PURE__ */ new Set(["java", "kt", "cs", "ts", "tsx", "py", "go", "rs", "php"]);
var BODY_METHODS2 = /* @__PURE__ */ new Set(["POST", "PUT", "PATCH", "DELETE"]);
function matchClose(t, open, o, c) {
  let d = 0;
  for (let i = open; i < t.length; i++) {
    const ch = t[i];
    if (ch === o) d++;
    else if (ch === c && --d === 0) return i;
  }
  return -1;
}
function depth1(body) {
  let d = 0, out = "";
  for (const ch of body) {
    if (ch === "{") {
      d++;
      continue;
    }
    if (ch === "}") {
      d--;
      continue;
    }
    if (d === 0) out += ch;
  }
  return out;
}
function splitTop2(s, sep2 = ",") {
  const out = [];
  let d = 0, cur = "";
  for (const ch of s) {
    if ("([{<".includes(ch)) d++;
    else if (")]}>".includes(ch)) d--;
    if (ch === sep2 && d === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
var num = (s, key) => {
  const m = new RegExp(`\\b${key}\\w*\\s*[=:]\\s*(-?[\\d.]+)`, "i").exec(s ?? "");
  return m ? Number(m[1]) : void 0;
};
var firstNum = (s) => {
  const m = /^\s*(-?[\d.]+)/.exec(s ?? "");
  return m ? Number(m[1]) : void 0;
};
function annos(text) {
  text = text.replace(/\[\s*((?:[A-Za-z_][\w.]*(?:\((?:[^()]|\([^()]*\))*\))?\s*,\s*)+[A-Za-z_][\w.]*(?:\((?:[^()]|\([^()]*\))*\))?)\s*\]/g, (_m, inner) => splitTop2(inner).map((x) => `[${x.trim()}]`).join(" "));
  return [...text.matchAll(/(?:@|#\[|\[)\s*(?:field:|get:|param:|property:)?([\w.\\]+)(?:\(((?:[^()]|\([^()]*\))*)\))?/g)].map((m) => ({ name: m[1].split(/[.\\]/).pop().toLowerCase(), args: m[2] ?? "" }));
}
function applyAnnos(list, f) {
  for (const a of list) {
    switch (a.name) {
      case "notnull":
      case "notblank":
      case "notempty":
      case "nonnull":
      case "required":
      case "bindrequired":
      case "jsonrequired":
      case "isnotempty":
      case "isdefined":
        f.required = true;
        break;
      case "column":
      case "jsonproperty":
      case "schema":
      case "apimodelproperty":
      case "joincolumn":
        if (/(?:nullable\s*=\s*false|required\s*=\s*true)/.test(a.args)) f.required = true;
        break;
      case "isoptional":
        f.required = false;
        break;
      case "email":
      case "emailaddress":
      case "isemail":
        f.cons.email = true;
        break;
      case "url":
      case "isurl":
        f.cons.url = true;
        break;
      case "isuuid":
        f.cons.uuid = true;
        break;
      case "size":
      case "length":
      case "stringlength":
      case "minlength":
      case "maxlength":
      case "ismin": {
        const [p0, p1] = a.args.split(",");
        const mn = num(a.args, "min") ?? (a.name === "minlength" ? firstNum(a.args) : void 0) ?? (a.name === "length" && !/=/.test(a.args) ? firstNum(p0) : void 0);
        const mx = num(a.args, "max") ?? (a.name === "maxlength" || a.name === "stringlength" ? firstNum(a.args) : void 0) ?? (a.name === "length" && !/=/.test(a.args) ? firstNum(p1) : void 0);
        if (mn !== void 0) f.cons.minLen = mn;
        if (mx !== void 0) f.cons.maxLen = mx;
        break;
      }
      case "min":
      case "decimalmin":
      case "min_":
        f.cons.min = firstNum(a.args) ?? num(a.args, "value");
        break;
      case "max":
      case "decimalmax":
        f.cons.max = firstNum(a.args) ?? num(a.args, "value");
        break;
      case "range": {
        const [p0, p1] = a.args.split(",");
        f.cons.min = num(a.args, "min") ?? firstNum(p0);
        f.cons.max = num(a.args, "max") ?? firstNum(p1);
        break;
      }
      case "positive":
        f.cons.min = 1;
        break;
      case "positiveorzero":
        f.cons.min = 0;
        break;
      case "past":
      case "pastorpresent":
        f.cons.past = true;
        break;
      case "future":
      case "futureorpresent":
        f.cons.future = true;
        break;
      case "isin": {
        const m = /\[([^\]]*)\]/.exec(a.args);
        if (m) f.cons.oneOf = m[1].split(",").map((x) => x.trim().replace(/^['"]|['"]$/g, ""));
        break;
      }
    }
  }
}
var mk2 = (name, file, fields, extra = {}) => ({ name, file, fields, marked: fields.some((f) => f.required), ...extra });
var newField = (name, type, required = false) => ({ name, type, required, cons: {} });
var enumConsts = (body) => splitTop2(body.split(";")[0]).map((x) => /^\s*(\w+)/.exec(x)?.[1]).filter((x) => !!x);
var javaKotlin = (text, file) => {
  const out = [];
  for (const m of text.matchAll(/\benum\s+(?:class\s+)?(\w+)[^{;]*\{/g)) {
    const close = matchClose(text, m.index + m[0].length - 1, "{", "}");
    if (close > 0) out.push(mk2(m[1], file, [], { enumValues: enumConsts(text.slice(m.index + m[0].length, close)) }));
  }
  const ctor = (name, params, kotlin) => {
    const fields = [];
    for (const p of splitTop2(params)) {
      const a = annos(p.match(/^(?:\s*@[\w.:]+(?:\((?:[^()]|\([^()]*\))*\))?)*/)?.[0] ?? "");
      const rest = p.replace(/^(?:\s*@[\w.:]+(?:\((?:[^()]|\([^()]*\))*\))?)*/, "").replace(/\b(?:final|private|public|protected|override|vararg)\b/g, "").replace(/\b(?:val|var)\b/, "").trim();
      let name2, type, dflt = false;
      if (kotlin) {
        const mm = /^(\w+)\s*:\s*([^=]+?)\s*(=.*)?$/s.exec(rest);
        if (!mm) continue;
        [, name2, type] = mm;
        dflt = !!mm[3];
      } else {
        const mm = /^(.+?)\s+(\w+)$/s.exec(rest);
        if (!mm) continue;
        [, type, name2] = mm;
      }
      const f = newField(name2, type.trim(), kotlin ? !/\?$/.test(type.trim()) && !dflt : false);
      applyAnnos(a, f);
      fields.push(f);
    }
    return fields;
  };
  for (const m of text.matchAll(/\brecord\s+(\w+)\s*(?:<[^>]*>)?\s*\(/g)) {
    const close = matchClose(text, m.index + m[0].length - 1, "(", ")");
    if (close > 0) out.push(mk2(m[1], file, ctor(m[1], text.slice(m.index + m[0].length, close), false)));
  }
  for (const m of text.matchAll(/\b(?:data\s+|open\s+|sealed\s+|abstract\s+)*class\s+(\w+)\s*(?:<[^>]*>)?\s*(?:(?:private|internal|public)\s+)?(?:constructor\s*)?\(/g)) {
    if (!/\.kt$/.test(file)) continue;
    const close = matchClose(text, m.index + m[0].length - 1, "(", ")");
    if (close > 0) out.push(mk2(m[1], file, ctor(m[1], text.slice(m.index + m[0].length, close), true)));
  }
  for (const m of text.matchAll(/\b(?:public\s+|private\s+|protected\s+|static\s+|final\s+|abstract\s+)*(?:class)\s+(\w+)(?:<[^>]*>)?[^{;(]*\{/g)) {
    if (/\.kt$/.test(file)) continue;
    const open = m.index + m[0].length - 1, close = matchClose(text, open, "{", "}");
    if (close < 0) continue;
    const top = depth1(text.slice(open + 1, close));
    const fields = [];
    for (const f of top.matchAll(/((?:@[\w.]+(?:\((?:[^()]|\([^()]*\))*\))?\s*)*)((?:(?:private|protected|public|static|final|transient|volatile)\s+)*)([\w.]+(?:<[^;=(){}]*>)?(?:\[\])?)\s+(\w+)\s*(?:=\s*[^;]+)?;/g)) {
      if (/static/.test(f[2])) continue;
      const fl = newField(f[4], f[3]);
      applyAnnos(annos(f[1]), fl);
      fields.push(fl);
    }
    out.push(mk2(m[1], file, fields));
  }
  return out;
};
var csharp = (text, file) => {
  const out = [];
  for (const m of text.matchAll(/\benum\s+(\w+)[^{]*\{/g)) {
    const c = matchClose(text, m.index + m[0].length - 1, "{", "}");
    if (c > 0) out.push(mk2(m[1], file, [], { enumValues: enumConsts(text.slice(m.index + m[0].length, c)) }));
  }
  for (const m of text.matchAll(/\b(?:record|class|struct)\s+(\w+)\s*(?:<[^>]*>)?\s*(\()?/g)) {
    const fields = [];
    let pos = m.index + m[0].length;
    if (m[2]) {
      const c = matchClose(text, pos - 1, "(", ")");
      for (const p of splitTop2(text.slice(pos, c))) {
        const mm = /^((?:\s*\[[^\]]*\])*)\s*([\w<>?\[\],.]+)\s+(\w+)/.exec(p);
        if (mm) {
          const f = newField(mm[3], mm[2]);
          applyAnnos(annos(mm[1]), f);
          fields.push(f);
        }
      }
      pos = c;
    }
    const open = text.indexOf("{", pos);
    const semi = text.indexOf(";", pos);
    if (open >= 0 && (semi < 0 || open < semi)) {
      const close = matchClose(text, open, "{", "}");
      for (const p of text.slice(open + 1, close).matchAll(/((?:\[[^\]]*\]\s*)*)public\s+(required\s+)?([\w<>?\[\],.]+)\s+(\w+)\s*\{\s*get/g)) {
        const f = newField(p[4], p[3], !!p[2]);
        applyAnnos(annos(p[1]), f);
        if (!f.required && /^(?:int|long|short|decimal|double|float|byte)$/.test(p[3]) && (f.cons.min !== void 0 || f.cons.max !== void 0)) f.required = true;
        fields.push(f);
      }
    }
    if (fields.length) out.push(mk2(m[1], file, fields));
  }
  return out;
};
var typescript = (text, file) => {
  const out = [];
  for (const m of text.matchAll(/\benum\s+(\w+)\s*\{/g)) {
    const c = matchClose(text, m.index + m[0].length - 1, "{", "}");
    out.push(mk2(m[1], file, [], { enumValues: splitTop2(text.slice(m.index + m[0].length, c)).map((x) => /=\s*['"]([^'"]*)['"]/.exec(x)?.[1] ?? /^\s*(\w+)/.exec(x)?.[1] ?? "").filter(Boolean) }));
  }
  for (const m of text.matchAll(/\b(class|interface)\s+(\w+)(?:<[^>]*>)?[^{]*\{/g)) {
    const open = m.index + m[0].length - 1, close = matchClose(text, open, "{", "}");
    if (close < 0) continue;
    const body = depth1(text.slice(open + 1, close));
    const fields = [];
    for (const f of body.matchAll(/((?:@\w+(?:\((?:[^()]|\([^()]*\))*\))?\s*)*)(?:(?:public|private|protected|readonly)\s+)*(\w+)(\?|!)?\s*:\s*([^;=\n]+)/g)) {
      const fl = newField(f[2], f[4].trim(), f[3] !== "?");
      const a = annos(f[1]);
      applyAnnos(a, fl);
      if (m[1] === "class" && f[3] === "?") fl.required = false;
      if (m[1] === "class" && !a.length) fl.required = f[3] !== "?";
      const en = /IsEnum\((\w+)\)/.exec(f[1]);
      if (en) fl.type = en[1];
      fields.push(fl);
    }
    out.push(mk2(m[2], file, fields, { marked: true }));
  }
  return out;
};
var python = (text, file) => {
  const out = [];
  const lines2 = text.split("\n");
  for (let i = 0; i < lines2.length; i++) {
    const m = /^class\s+(\w+)\s*(?:\(([^)]*)\))?\s*:/.exec(lines2[i]);
    if (!m) continue;
    const bases = m[2] ?? "";
    const fields = [];
    const consts = [];
    const isEnum = /Enum/.test(bases);
    for (let j = i + 1; j < lines2.length; j++) {
      const l = lines2[j];
      if (l.trim() && !/^\s/.test(l)) break;
      const f = /^\s{2,8}(\w+)\s*:\s*([^=#]+?)\s*(?:=\s*(.+?))?\s*(?:#.*)?$/.exec(l);
      if (f && !/^(def|class)$/.test(f[1])) {
        const fl = newField(f[1], f[2].trim());
        const d = f[3];
        if (d === void 0) fl.required = true;
        else if (/^Field\(/.test(d)) {
          const inner = d.slice(6, -1);
          const first = splitTop2(inner)[0]?.trim() ?? "";
          fl.required = first === "..." ? true : first && !/^\w+\s*=/.test(first) ? false : !/\bdefault(_factory)?\s*=/.test(inner);
          fl.cons.minLen = num(inner, "min_length");
          fl.cons.maxLen = num(inner, "max_length");
          {
            const ge = num(inner, "ge"), gt = num(inner, "gt"), le = num(inner, "le"), lt = num(inner, "lt");
            fl.cons.min = ge ?? (gt !== void 0 ? gt + 1 : void 0);
            fl.cons.max = le ?? (lt !== void 0 ? lt - 1 : void 0);
          }
        } else fl.required = false;
        if (/^ClassVar|^Final/.test(fl.type)) continue;
        fields.push(fl);
        continue;
      }
      const e = isEnum && /^\s+(\w+)\s*=\s*(.+?)\s*$/.exec(l);
      if (e) consts.push(e[2].replace(/^['"]|['"]$/g, ""));
      const s = /^\s+(\w+)\s*=\s*(?:serializers\.)?(\w+Field|\w+Serializer)\((.*)\)\s*$/.exec(l);
      if (s && /Serializer|Field/.test(bases + s[2])) {
        const fl = newField(s[1], s[2].replace("Field", "").toLowerCase() || "string", !/required\s*=\s*False|read_only\s*=\s*True|default\s*=/.test(s[3]));
        fl.cons.maxLen = num(s[3], "max_length");
        fields.push(fl);
      }
    }
    if (isEnum) out.push(mk2(m[1], file, [], { enumValues: consts }));
    else if (fields.length) out.push(mk2(m[1], file, fields, { marked: true }));
  }
  return out;
};
var golang = (text, file) => {
  const out = [];
  for (const m of text.matchAll(/\btype\s+(\w+)\s+struct\s*\{/g)) {
    const close = matchClose(text, m.index + m[0].length - 1, "{", "}");
    const fields = [];
    for (const l of text.slice(m.index + m[0].length, close).split("\n")) {
      const f = /^\s*(\w+)\s+([\w.*\[\]{}]+)\s*(?:`([^`]*)`)?/.exec(l);
      if (!f) continue;
      const tag = f[3] ?? "";
      const json2 = /json:"([^",]*)/.exec(tag)?.[1];
      if (json2 === "-") continue;
      const fl = newField(json2 || f[1], f[2].replace(/^\*/, ""), /(?:binding|validate|validation):"[^"]*\brequired\b/.test(tag));
      if (/(?:binding|validate):"[^"]*\bemail\b/.test(tag)) fl.cons.email = true;
      const mn = /(?:binding|validate):"[^"]*\bmin=(-?[\d.]+)/.exec(tag)?.[1];
      if (mn) /^(string)$/.test(fl.type) ? fl.cons.minLen = Number(mn) : fl.cons.min = Number(mn);
      const oo = /oneof=([^",]+)/.exec(tag)?.[1];
      if (oo) fl.cons.oneOf = oo.split(" ");
      fields.push(fl);
    }
    out.push(mk2(m[1], file, fields));
  }
  return out;
};
var rust = (text, file) => {
  const out = [];
  for (const m of text.matchAll(/\bstruct\s+(\w+)\s*(?:<[^>]*>)?\s*\{/g)) {
    const close = matchClose(text, m.index + m[0].length - 1, "{", "}");
    const fields = [];
    const body = text.slice(m.index + m[0].length, close);
    for (const f of body.matchAll(/((?:#\[[^\]]*\]\s*)*)(?:pub(?:\([^)]*\))?\s+)?(\w+)\s*:\s*([^,\n]+),?/g)) {
      const a = f[1];
      const fl = newField(f[2], f[3].trim(), !/^Option</.test(f[3].trim()) && !/serde\([^)]*default/.test(a));
      if (/validate\([^)]*email/.test(a)) fl.cons.email = true;
      fields.push(fl);
    }
    out.push(mk2(m[1], file, fields, { marked: true }));
  }
  return out;
};
var php = (text, file) => {
  const out = [];
  for (const m of text.matchAll(/\bclass\s+(\w+)[^{]*\{/g)) {
    const open = m.index + m[0].length - 1, close = matchClose(text, open, "{", "}");
    const body = text.slice(open + 1, close);
    const fields = [];
    const rf = /function\s+rules\s*\([^)]*\)[^{]*\{[\s\S]*?return\s*\[/.exec(body);
    const rules = rf ? [rf[0], body.slice(rf.index + rf[0].length, matchClose(body, rf.index + rf[0].length - 1, "[", "]"))] : null;
    if (rules) for (const r of rules[1].matchAll(/['"]([\w.*]+)['"]\s*=>\s*(\[[^\]]*\]|['"][^'"]*['"])/g)) {
      if (r[1].includes(".")) continue;
      const spec = r[2];
      const fl = newField(r[1], /integer|numeric/.test(spec) ? "int" : /boolean/.test(spec) ? "bool" : /array/.test(spec) ? "array" : /date/.test(spec) ? "date" : "string", /\brequired\b/.test(spec));
      if (/email/.test(spec)) fl.cons.email = true;
      if (/url/.test(spec)) fl.cons.url = true;
      if (/uuid/.test(spec)) fl.cons.uuid = true;
      const inn = /\bin:([^'"|,\]]+(?:,[^'"|\]]+)*)/.exec(spec);
      if (inn) fl.cons.oneOf = inn[1].split(",");
      const mn = /\bmin:(\d+)/.exec(spec)?.[1];
      if (mn) fl.type === "string" ? fl.cons.minLen = Number(mn) : fl.cons.min = Number(mn);
      fields.push(fl);
    }
    for (const p of body.matchAll(/((?:#\[[^\]]*\]\s*|\/\*\*[\s\S]*?\*\/\s*)*)public\s+(?:readonly\s+)?(\??[\w\\]+)\s+\$(\w+)/g)) {
      const fl = newField(p[3], p[2], false);
      applyAnnos(annos(p[1]), fl);
      fields.push(fl);
    }
    if (fields.length) out.push(mk2(m[1], file, fields, { marked: true }));
  }
  return out;
};
var EXTRACT = { java: javaKotlin, kt: javaKotlin, cs: csharp, ts: typescript, tsx: typescript, py: python, go: golang, rs: rust, php };
var NUMERIC = /^(?:int|integer|long|short|byte|float|double|decimal|bigdecimal|biginteger|number|numeric|float32|float64|int8|int16|int32|int64|uint|uint8|uint16|uint32|uint64|u8|u16|u32|u64|i8|i16|i32|i64|f32|f64|usize|isize|real|positiveint|nonnegativeint)$/i;
var DATETIME = /^(?:datetime|localdatetime|instant|offsetdatetime|zoneddatetime|time\.time|timestamp|datetimeoffset|date-time)$/i;
var DATEONLY = /^(?:date|localdate|dateonly|naivedate)$/i;
var LISTY = /^(?:list|set|collection|iterable|iterator|ienumerable|icollection|ilist|array|vec|sequence|tuple|frozenset|readonlylist|arraylist|hashset)$/i;
var MAPPY = /^(?:map|dict|dictionary|hashmap|record|object|any|jsonnode|jsonobject|mapping|json|idictionary|treemap|linkedhashmap|btreemap)$/i;
function byName(name) {
  const n = name.toLowerCase();
  if (/email/.test(n)) return "authprobe@example.com";
  if (/password|passwd|secret/.test(n)) return "Authprobe-1";
  if (/(?:^|_)(?:url|uri|link|website)$|url$/.test(n)) return "https://example.com";
  if (/phone|mobile/.test(n)) return "+15555550100";
  if (/(?:^|_)(?:id|uuid|guid)$|id$/.test(n)) return "00000000-0000-4000-8000-000000000001";
  return "string";
}
function sampleType(t0, name, f, idx, depth, seen) {
  if (depth > 5) return null;
  let t = t0.replace(/\s+/g, "").replace(/^(?:Optional\[|Nullable<|Optional<)(.*)[\]>]$/, "$1").replace(/\|None$|^None\||\?$|^\*|^&/g, "").replace(/^Annotated\[([^,]+),.*\]$/, "$1");
  let m;
  if ((m = /^\[\](.+)$/.exec(t)) || (m = /^(.+)\[\]$/.exec(t))) return [sampleType(m[1], name, void 0, idx, depth + 1, seen)];
  if (m = /^([\w.]+)[<[](.+)[>\]]$/.exec(t)) {
    const base = m[1].split(".").pop();
    if (LISTY.test(base)) return [sampleType(splitTop2(m[2])[0], name, void 0, idx, depth + 1, seen)];
    if (MAPPY.test(base)) return {};
    if (/^(?:optional|nullable|option|maybe|monolithic)$/i.test(base)) return sampleType(m[2], name, f, idx, depth, seen);
    t = base;
  }
  t = t.split(".").pop().replace(/\?$/, "");
  const c = f?.cons ?? {};
  if (c.oneOf?.length) return c.oneOf[0];
  if (/^(?:bool|boolean)$/i.test(t)) return true;
  if (NUMERIC.test(t) || /^(?:conint|confloat|pydantic\.\w*int)/i.test(t)) {
    let v = c.min ?? 1;
    if (c.max !== void 0 && v > c.max) v = c.max;
    return v;
  }
  if (/^(?:uuid|guid)$/i.test(t) || c.uuid) return "00000000-0000-4000-8000-000000000001";
  if (DATETIME.test(t)) return c.past ? "2000-01-01T00:00:00Z" : c.future ? "2999-01-01T00:00:00Z" : "2024-01-01T00:00:00Z";
  if (DATEONLY.test(t)) return c.past ? "2000-01-01" : c.future ? "2999-01-01" : "2024-01-01";
  if (/^(?:emailstr|email)$/i.test(t) || c.email) return "authprobe@example.com";
  if (/^(?:httpurl|anyurl|url|uri)$/i.test(t) || c.url) return "https://example.com";
  if (MAPPY.test(t)) return {};
  const model = idx.get(t);
  if (model) {
    if (model.enumValues?.length) return model.enumValues[0];
    if (seen.includes(model.name)) return null;
    return sampleModel(model, idx, depth + 1, [...seen, model.name]);
  }
  let s = byName(name);
  if (c.minLen && s.length < c.minLen) s = s.padEnd(c.minLen, "x");
  if (c.maxLen && s.length > c.maxLen) s = s.slice(0, c.maxLen);
  return s;
}
function sampleModel(m, idx, depth, seen) {
  const pick = m.marked ? m.fields.filter((f) => f.required) : m.fields;
  const out = {};
  for (const f of pick) out[f.name] = sampleType(f.type, f.name, f, idx, depth, seen);
  return out;
}
var PLAIN = /* @__PURE__ */ new Set(["string", "int", "integer", "long", "boolean", "bool", "double", "float", "request", "response", "httprequest", "httpresponse", "httpservletrequest", "httpservletresponse", "context", "ctx", "req", "res", "principal", "authentication", "bindingresult", "model", "pageable", "multipartfile", "headers", "session", "cancellationtoken", "iformfile", "depends", "backgroundtasks", "uuid", "datetime", "date", "fastifyrequest", "fastifyreply", "fastifyinstance", "nextrequest", "nextresponse", "nextapirequest", "nextapiresponse", "expressrequest", "expressresponse", "koacontext", "hapirequest"]);
function signature(text, from) {
  let d = 0, seenParen = false;
  for (let i = from; i < Math.min(text.length, from + 3e3); i++) {
    const ch = text[i];
    if (ch === "(") {
      d++;
      seenParen = true;
    } else if (ch === ")") d--;
    else if (ch === "{" && d === 0 && seenParen) return text.slice(from, i);
    else if (ch === ":" && d === 0 && seenParen && /\)\s*(?:->[^:\n]+)?$/.test(text.slice(Math.max(from, i - 80), i)) && /\bdef\b/.test(text.slice(from, i))) return text.slice(from, i);
  }
  return text.slice(from, from + 1500);
}
function candidateTypes(win, ext, idx) {
  const out = [];
  const push = (t) => {
    if (t && !out.includes(t)) out.push(t);
  };
  let m;
  if (ext === "java" || ext === "kt") {
    const re = /@RequestBody\s+(?:@\w+(?:\((?:[^()]|\([^()]*\))*\))?\s+)*(?:final\s+)?(?:(?:\w+\s*:\s*)?)([A-Z]\w*)/g;
    while (m = re.exec(win)) push(m[1]);
    const kt = /@RequestBody\s+(?:@\w+\s+)*\w+\s*:\s*(?:List<|Set<)?([A-Z]\w*)/g;
    while (m = kt.exec(win)) push(m[1]);
    const jx = /@(?:BeanParam|Valid)\s+(?:@\w+\s+)*([A-Z]\w*)\s+\w+/g;
    while (m = jx.exec(win)) push(m[1]);
    for (const p of splitTop2(win.slice(win.lastIndexOf("(") >= 0 ? win.indexOf("(", win.search(/\b\w+\s*\(/)) + 1 : 0))) {
      const mm = /^\s*(?:final\s+)?([A-Z]\w*)(?:<[^>]*>)?\s+\w+\s*\)?\s*$/.exec(p.replace(/\)\s*$/, ""));
      if (mm && !/@/.test(p)) push(mm[1]);
    }
  } else if (ext === "cs") {
    const re = /\[FromBody\]\s*([A-Z]\w*)/g;
    while (m = re.exec(win)) push(m[1]);
    for (const p of win.matchAll(/[(,]\s*(?:\[\w+(?:\([^)]*\))?\]\s*)*([A-Z]\w*)(?:<[^>]*>)?\s+\w+/g)) push(p[1]);
  } else if (ext === "ts" || ext === "tsx" || ext === "js" || ext === "mjs" || ext === "cjs") {
    const re = /@Body\([^)]*\)\s*\w+\s*:\s*([A-Z]\w*)/g;
    while (m = re.exec(win)) push(m[1]);
    const fb = /\bBody\s*:\s*([A-Z]\w*)/g;
    while (m = fb.exec(win)) push(m[1]);
    const ex = /Request<[^,>]*,[^,>]*,\s*([A-Z]\w*)/g;
    while (m = ex.exec(win)) push(m[1]);
    const ty = /\(\s*\w+\s*:\s*([A-Z]\w*)\b/g;
    while (m = ty.exec(win)) push(m[1]);
  } else if (ext === "py") {
    for (const p of win.matchAll(/(\w+)\s*:\s*(?:Annotated\[\s*)?(?:List\[|list\[)?([A-Z]\w*)/g)) push(p[2]);
  } else if (ext === "go") {
    for (const p of win.matchAll(/(?:ShouldBind\w*|Bind\w*|BodyParser|Decode)\(\s*&?(\w+)\s*\)/g)) {
      const d = new RegExp(`(?:var\\s+${p[1]}\\s+|${p[1]}\\s*:?=\\s*&?(?:new\\()?)\\*?([\\w.]+)`).exec(win);
      if (d) push(d[1].split(".").pop());
    }
  } else if (ext === "rs") {
    for (const p of win.matchAll(/(?:web::)?(?:Json|Form)\s*<\s*([A-Z]\w*)\s*>/g)) push(p[1]);
  } else if (ext === "php") {
    for (const p of win.matchAll(/function\s+\w+\s*\(\s*(?:[\w\\]+\s+\$\w+\s*,\s*)*([A-Z]\w*)\s+\$\w+/g)) push(p[1]);
  }
  return out.filter((t) => idx.has(t) && !PLAIN.has(t.toLowerCase()) && !idx.get(t).enumValues);
}
function inferredFields(win, pathParams) {
  const names = /* @__PURE__ */ new Set();
  let m;
  const d = /\{([^{}]+)\}\s*=\s*(?:req|request|ctx\.request)\.(?:body|json)/g;
  while (m = d.exec(win)) for (const n of m[1].split(",")) {
    const k = n.trim().split(":")[0].replace(/[=\s].*$/, "").trim();
    if (/^\w+$/.test(k)) names.add(k);
  }
  const a = /(?:req|request|ctx\.request)\.body\.(\w+)/g;
  while (m = a.exec(win)) names.add(m[1]);
  const p = /request\.(?:json|get_json\(\)|form)(?:\[|\.get\()\s*['"](\w+)['"]/g;
  while (m = p.exec(win)) names.add(m[1]);
  const q = /\bdata\[['"](\w+)['"]\]|\bdata\.get\(\s*['"](\w+)['"]/g;
  while (m = q.exec(win)) names.add(m[1] ?? m[2]);
  const ph = /\$(?:data|body|input|payload|json|params|req)\[['"](\w+)['"]\]/g;
  while (m = ph.exec(win)) names.add(m[1]);
  const rb = /\bparams\[:(\w+)\]|\bparams\[['"](\w+)['"]\]|\bpayload\[['"](\w+)['"]\]/g;
  while (m = rb.exec(win)) names.add(m[1] ?? m[2] ?? m[3]);
  const alias = /(?:\b(?:const|let|var)\s+|^|[\s;(])(\w+)\s*(?::=|=)\s*(?:await\s+)?(?:[\w.]*?(?:JSON\.parse|json\.loads?|readJson|readBody|parseBody|parseJson|getJson|get_json|json_body|read_json|bodyJson)\w*\s*\(|(?:req|request|ctx|c)\s*\.\s*(?:json|get_json|bodyJson)\s*\(|(?:req|request)\.body\s*(?:;|$))/gm;
  const dc = /\{([^{}]+)\}\s*=\s*(?:await\s+)?[\w.]*?(?:JSON\.parse|json\.loads?|readJson|readBody|parseBody|parseJson|getJson|get_json|json_body|read_json|bodyJson)\w*\s*\(/g;
  while (m = dc.exec(win)) for (const n of m[1].split(",")) {
    const k = n.trim().split(/[:=\s]/)[0];
    if (/^\w+$/.test(k)) names.add(k);
  }
  const aliases = /* @__PURE__ */ new Set();
  while (m = alias.exec(win)) aliases.add(m[1]);
  const NOT_FIELD = /* @__PURE__ */ new Set(["length", "toString", "hasOwnProperty", "constructor", "prototype", "keys", "values", "entries", "map", "forEach", "then", "catch", "get", "items", "update", "pop", "copy", "format", "size"]);
  for (const a2 of aliases) {
    const re = new RegExp(`\\b${a2}\\s*(?:\\??\\.\\s*(\\w+)\\b(?!\\s*\\()|\\[\\s*['"\`](\\w+)['"\`]\\s*\\]|\\.get\\(\\s*['"](\\w+)['"])`, "g");
    while (m = re.exec(win)) {
      const n = m[1] ?? m[2] ?? m[3];
      if (n && !NOT_FIELD.has(n)) names.add(n);
    }
    const ds = new RegExp(`\\{([^{}]+)\\}\\s*=\\s*(?:await\\s+)?${a2}\\b`, "g");
    while (m = ds.exec(win)) for (const n of m[1].split(",")) {
      const k = n.trim().split(/[:=\\s]/)[0];
      if (/^\\w+$/.test(k)) names.add(k);
    }
  }
  return [...names].filter((n) => !pathParams.has(n)).map((n) => newField(n, "string", true));
}
function nameValue(name) {
  if (/(?:^|_)(?:price|amount|qty|quantity|count|age|total|number|size|limit|page|num|cost|balance|weight)$|^(?:price|amount|qty|quantity|count|age|total|limit|page)/i.test(name)) return 1;
  if (/^(?:is|has|can|should)[A-Z_]|(?:enabled|active|flag|verified|public)$/.test(name)) return true;
  return byName(name);
}
function attachBodies(files, endpoints, root) {
  const stats = { fromSource: 0, inferred: 0, unknown: 0, unknownEndpoints: [] };
  const needs = endpoints.filter((e) => BODY_METHODS2.has(e.method) && !e.requestBody && e.refs?.some((r) => r.source === "code"));
  if (!needs.length) return stats;
  const cache = /* @__PURE__ */ new Map();
  const read = (rel) => {
    if (cache.has(rel)) return cache.get(rel);
    let s = null;
    try {
      const text = readFileSync4(`${root}/${rel}`, "utf8");
      s = { text, lines: text.split("\n"), ext: rel.split(".").pop().toLowerCase() };
    } catch {
    }
    cache.set(rel, s);
    return s;
  };
  const idx = /* @__PURE__ */ new Map();
  const funcs = [];
  for (const f of files) {
    if (!MODEL_EXTS.has(f.ext) && !["js", "mjs", "cjs"].includes(f.ext)) continue;
    const src = read(f.rel);
    if (!src) continue;
    if (EXTRACT[f.ext]) {
      for (const m of EXTRACT[f.ext](src.text, f.rel)) if (!idx.has(m.name) || idx.get(m.name).fields.length === 0 && m.fields.length) idx.set(m.name, m);
    }
    if (["go", "js", "mjs", "cjs", "ts", "php", "rs"].includes(f.ext)) for (const m of src.text.matchAll(/(?:(?:async\s+)?fn\s+(\w+)\s*[(<]|func\s+(?:\([^)]*\)\s*)?(\w+)\s*\(|function\s+(\w+)\s*\(|(?:async\s+)?function\s+(\w+)\s*\(|(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\()/g)) funcs.push({ name: m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5], rel: f.rel, at: m.index });
  }
  for (const e of needs) {
    const ref = e.refs.find((r) => r.source === "code");
    const src = read(ref.file);
    if (!src) continue;
    const start = src.lines.slice(0, Math.max(0, ref.line - 1)).reduce((n, l) => n + l.length + 1, 0);
    let win = ["java", "kt", "cs", "py", "ts", "tsx", "rs", "php"].includes(src.ext) ? signature(src.text, start) : src.text.slice(start, start + 2500).split(/\n(?=\s*(?:app|router|r|e|g|server|fastify|api|group)\.\w+\()/)[0];
    let types = candidateTypes(win, src.ext, idx);
    let bodyWin = src.text.slice(start, start + 2500).split(/\n(?=\s*(?:@\w+(?:\.\w+)*\.(?:route|get|post|put|patch|delete)\b|(?:app|router|r|e|g|server|fastify|api|group)\.\w+\(|Route::))/)[0];
    if (ref.framework === "hand-rolled router") {
      const nxt = /\n[^\n]*\b(?:pathname|path|url|route|uri)\b[^\n]*(?:startsWith|startswith|HasPrefix|start_with|str_starts_with|endsWith|===|==)/i.exec(bodyWin.slice(bodyWin.indexOf("\n") + 1));
      if (nxt) bodyWin = bodyWin.slice(0, bodyWin.indexOf("\n") + 1 + nxt.index);
    }
    if (!types.length) {
      const line = src.lines[ref.line - 1] ?? "";
      const h = (/(?:get|post|put|patch|delete|any)\(\s*(\w+)\s*\)/.exec(line) ?? /['"]\w+@(\w+)['"]/.exec(line) ?? /::class\s*,\s*['"](\w+)['"]/.exec(line) ?? /,\s*([\w.]+)\s*\)\s*;?\s*$/.exec(line))?.[1]?.split(".").pop();
      const fn = h && funcs.find((f) => f.name === h);
      if (fn) {
        const s2 = read(fn.rel);
        win = s2.text.slice(fn.at, fn.at + 3e3);
        bodyWin = win;
        types = candidateTypes(win, s2.ext, idx);
      }
    }
    if (types.length) {
      const model = idx.get(types[0]);
      e.requestBody = { contentType: "application/json", data: JSON.stringify(sampleModel(model, idx, 0, [model.name])) };
      e.bodyFrom = `${model.name} (${model.file})`;
      stats.fromSource++;
      continue;
    }
    const inf = inferredFields(bodyWin, new Set([...e.path.matchAll(/\{(\w+)\}/g)].map((x) => x[1])));
    if (inf.length) {
      e.requestBody = { contentType: "application/json", data: JSON.stringify(Object.fromEntries(inf.map((f) => [f.name, nameValue(f.name)]))) };
      e.bodyFrom = "fields read from handler code (inferred)";
      stats.inferred++;
      continue;
    }
    if (e.method !== "DELETE") {
      stats.unknown++;
      stats.unknownEndpoints.push(`${e.method} ${e.path}`);
    }
  }
  return stats;
}

// src/discover/specs.ts
var import_yaml = __toESM(require_dist(), 1);
import { readFileSync as readFileSync5 } from "node:fs";
function sniffSpec(head2, ext) {
  if (ext === "json") {
    if (/"(openapi|swagger)"\s*:\s*"/.test(head2)) return "openapi";
    if (/getpostman\.com\/json\/collection|"_postman_id"/.test(head2)) return "postman";
    return null;
  }
  if (/^\s*(openapi|swagger)\s*:\s*['"]?\d/m.test(head2)) return "openapi";
  return null;
}
function findLine(text, key) {
  const esc4 = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^\\s*["']?${esc4}["']?\\s*:`);
  const lines2 = text.split("\n");
  for (let i = 0; i < lines2.length; i++) if (re.test(lines2[i])) return i + 1;
  return 1;
}
function specPrefix(doc, baseUrlPath) {
  let p = "";
  if (typeof doc.basePath === "string") p = doc.basePath;
  else if (Array.isArray(doc.servers) && typeof doc.servers[0]?.url === "string") {
    const u = doc.servers[0].url;
    if (u.includes("{")) return "";
    try {
      p = u.startsWith("/") ? u : new URL(u).pathname;
    } catch {
      p = "";
    }
  }
  p = (normalizePath(p) ?? "").replace(/^\/$/, "");
  if (!p) return "";
  const base = baseUrlPath.replace(/\/+$/, "");
  return base === p || base.endsWith(p) ? "" : p;
}
function fromOpenApi(doc, text, file, baseUrlPath) {
  const prefix = specPrefix(doc, baseUrlPath);
  return endpointsFromOpenApi(doc).flatMap((e) => {
    const path = joinPaths(prefix, e.path) ?? e.path;
    const line = findLine(text, e.path);
    return [{ ...e, path, requestPath: joinPaths(prefix, e.requestPath) ?? e.requestPath, sources: ["spec"], refs: [{ source: "spec", file, line, confidence: "high" }], location: { file, line }, confidence: "high" }];
  });
}
function fromPostman(doc, text, file) {
  const out = [];
  const walk = (items) => {
    for (const it of items ?? []) {
      if (Array.isArray(it.item)) {
        walk(it.item);
        continue;
      }
      const req = it.request;
      if (!req) continue;
      const url = req.url;
      let raw = typeof url === "string" ? url : Array.isArray(url?.path) ? "/" + url.path.map((s) => typeof s === "string" ? s : s.value).join("/") : String(url?.raw ?? "");
      raw = raw.replace(/^\s*(?:https?:\/\/[^/]+|\{\{\w+\}\})/, "");
      const path = normalizePath(raw);
      if (!path) continue;
      const method = String(typeof req === "string" ? "GET" : req.method ?? "GET").toUpperCase();
      const line = findLine(text, it.name ?? "") || 1;
      let requestBody;
      if (typeof req === "object" && req.body?.mode === "raw" && typeof req.body.raw === "string" && req.body.raw.trim() && !/\{\{/.test(req.body.raw)) {
        const lang = req.body.options?.raw?.language;
        try {
          JSON.parse(req.body.raw);
          requestBody = { contentType: "application/json", data: req.body.raw };
        } catch {
          if (lang === "text") requestBody = { contentType: "text/plain", data: req.body.raw };
        }
      }
      out.push({ method, path, requestPath: path.replace(/\{[^}]+\}/g, "1"), ...requestBody ? { requestBody } : {}, public: false, scopes: [], sources: ["postman"], refs: [{ source: "postman", file, line, confidence: "high" }], location: { file, line }, confidence: "high" });
    }
  };
  walk(doc.item);
  return out;
}
function loadSpecFile(abs2, rel, kindHint, baseUrlPath = "") {
  const text = readFileSync5(abs2, "utf8");
  const isJson = /\.json$/i.test(abs2);
  const doc = isJson ? JSON.parse(text) : (0, import_yaml.parse)(text);
  if (!doc || typeof doc !== "object") throw new Error("not an object");
  const kind = kindHint ?? (doc.item || doc.info?._postman_id ? "postman" : "openapi");
  if (kind === "openapi" && !(doc.paths && typeof doc.paths === "object")) throw new Error('no "paths" object');
  return { file: rel, kind, endpoints: kind === "postman" ? fromPostman(doc, text, rel) : fromOpenApi(doc, text, rel, baseUrlPath) };
}

// src/discover/walk.ts
import { readdirSync, readFileSync as readFileSync6, statSync, existsSync as existsSync2, realpathSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
var IGNORE_DIRS = /* @__PURE__ */ new Set([
  "node_modules",
  ".git",
  ".hg",
  ".svn",
  "dist",
  "build",
  "out",
  "target",
  "vendor",
  "bin",
  "obj",
  ".venv",
  "venv",
  "__pycache__",
  ".tox",
  ".idea",
  ".vscode",
  ".gradle",
  ".next",
  ".nuxt",
  "coverage",
  ".terraform",
  "Pods",
  ".dart_tool",
  "site-packages",
  "authprobe-report",
  ".mypy_cache",
  ".pytest_cache"
]);
var TEST_DIRS = /* @__PURE__ */ new Set(["test", "tests", "__tests__", "spec", "specs", "e2e", "cypress", "__mocks__", "testdata", "testing", "integration-tests"]);
var TEST_FILE = /(\.(test|spec)\.[a-z]+$)|(_test\.(go|py|rb)$)|(^test_.*\.py$)|((Test|Tests|IT)\.(java|kt|cs|scala)$)|(_spec\.rb$)/;
function isToolDir(abs2) {
  try {
    const pj = join(abs2, "package.json");
    if (existsSync2(pj) && JSON.parse(readFileSync6(pj, "utf8")).name === "authprobe") return true;
    if (existsSync2(join(abs2, "authprobe.mjs"))) return true;
  } catch {
  }
  return false;
}
function gitignoreNames(root) {
  const out = /* @__PURE__ */ new Set();
  try {
    for (const raw of readFileSync6(join(root, ".gitignore"), "utf8").split(/\r?\n/)) {
      const l = raw.trim();
      if (!l || l.startsWith("#") || l.startsWith("!") || /[*?[\]]/.test(l)) continue;
      const n = l.replace(/^\/+|\/+$/g, "");
      if (n && !n.includes("/")) out.add(n);
    }
  } catch {
  }
  return out;
}
function walkRepo(o) {
  const root = realpathSync(o.root);
  const maxBytes = o.maxFileBytes ?? 15e5;
  const maxFiles = o.maxFiles ?? 2e5;
  const ignore = /* @__PURE__ */ new Set([...IGNORE_DIRS, ...gitignoreNames(root), ...(o.exclude ?? []).map((x) => x.replace(/^\.?\/+|\/+$/g, ""))]);
  let selfDir;
  try {
    selfDir = dirname(realpathSync(process.argv[1] ?? ""));
  } catch {
  }
  const files = [];
  let skippedTests = 0;
  let truncated = false;
  const visit = (dir, pkgTree = false) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (files.length >= maxFiles) {
        truncated = true;
        return;
      }
      const abs2 = join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (ignore.has(e.name)) continue;
        if (!o.includeTests && !pkgTree && TEST_DIRS.has(e.name)) {
          skippedTests++;
          continue;
        }
        if (isToolDir(abs2) || selfDir && abs2 === selfDir) continue;
        const relDir = relative(root, abs2).split(sep).join("/");
        if (ignore.has(relDir)) continue;
        visit(abs2, pkgTree || e.name === "main" && basename(dir) === "src");
      } else if (e.isFile()) {
        if (ignore.has(e.name)) continue;
        if (e.name === "authprobe.mjs") continue;
        if (!o.includeTests && TEST_FILE.test(e.name)) {
          skippedTests++;
          continue;
        }
        let size = 0;
        try {
          size = statSync(abs2).size;
        } catch {
          continue;
        }
        if (size === 0 || size > maxBytes) continue;
        const dot = e.name.lastIndexOf(".");
        files.push({ abs: abs2, rel: relative(root, abs2).split(sep).join("/"), ext: dot > 0 ? e.name.slice(dot + 1).toLowerCase() : "", name: basename(e.name), size });
      }
    }
  };
  visit(root);
  return { files, skippedTests, truncated };
}

// src/discover/index.ts
var head = (abs2, n = 4096) => {
  const fd = openSync(abs2, "r");
  try {
    const b = Buffer.alloc(n);
    const len = readSync(fd, b, 0, n, 0);
    return b.toString("utf8", 0, len);
  } finally {
    closeSync(fd);
  }
};
function discoverEndpoints(o) {
  const warnings = [];
  const root = realpathSync2(o.root);
  const walked = walkRepo({ root, exclude: o.exclude, includeTests: o.includeTests, maxFileBytes: 5e6 });
  if (walked.truncated) warnings.push("repository is very large: scan stopped at the file limit");
  const specs = [];
  const all = [];
  for (const f of walked.files) {
    if (!["json", "yaml", "yml"].includes(f.ext)) continue;
    let kind;
    try {
      kind = sniffSpec(head(f.abs), f.ext);
    } catch {
      continue;
    }
    if (!kind) continue;
    try {
      const s = loadSpecFile(f.abs, f.rel, kind, o.baseUrlPath ?? "");
      specs.push({ file: s.file, kind: s.kind, endpoints: s.endpoints.length });
      all.push(...s.endpoints);
    } catch (e) {
      warnings.push(`could not parse ${f.rel} as ${kind}: ${e.message}`);
    }
  }
  let frameworks = {}, hints = [], filesScanned = 0, lowConfidenceCandidates = 0;
  if (o.codeScan !== false) {
    let extra;
    const rulesPath = o.rulesFile ?? (existsSync3(join2(root, "authprobe.rules.json")) ? join2(root, "authprobe.rules.json") : void 0);
    if (rulesPath) {
      try {
        extra = compileCustomRules(JSON.parse(readFileSync7(rulesPath, "utf8")));
      } catch (e) {
        warnings.push(`custom rules file ignored (${rulesPath}): ${e.message}`);
      }
    }
    const scan = scanCode(walked.files, { extraRules: extra });
    const withPrefix = (e) => {
      if (!o.prefix) return e;
      const p = "/" + [o.prefix, e.path].map((x) => x.replace(/^\/+|\/+$/g, "")).filter(Boolean).join("/");
      return { ...e, path: p, requestPath: p.replace(/\{[^}]+\}/g, "1") };
    };
    all.push(...scan.endpoints.map(withPrefix));
    const known = new Set([...all].map((e) => `${e.method} ${compareKey(e.path)}`));
    const fresh = scan.heuristic.filter((e) => !known.has(`${e.method} ${compareKey(e.path)}`));
    if (o.heuristic) all.push(...fresh.map(withPrefix));
    else lowConfidenceCandidates = fresh.length;
    frameworks = scan.frameworks;
    hints = scan.hints;
    filesScanned = scan.scanned;
  }
  const endpoints = mergeEndpoints(all);
  if (o.codeScan !== false) attachGuards(walked.files, endpoints, (f) => {
    try {
      return readFileSync7(f.abs, "utf8");
    } catch {
      return void 0;
    }
  });
  if (o.codeScan !== false) attachQueryParams(walked.files, endpoints, (f) => {
    try {
      return readFileSync7(f.abs, "utf8");
    } catch {
      return void 0;
    }
  });
  const bodies = o.codeScan === false ? { fromSource: 0, inferred: 0, unknown: 0, unknownEndpoints: [] } : attachBodies(walked.files, endpoints, root);
  if (!endpoints.length) warnings.push("no endpoints found: no OpenAPI/Swagger/Postman file and no recognised route definitions (try --heuristic, add authprobe.rules.json, or pass --openapi/--endpoints)");
  return { root, endpoints, specs, filesScanned, frameworks, hints, warnings, lowConfidenceCandidates, skippedTestFiles: walked.skippedTests, bodies };
}

// src/coverage.ts
function annotateResults(report, endpoints) {
  const by = new Map(endpoints.map((e) => [`${e.method} ${e.path}`, e]));
  for (const r of report.results) {
    const loc = by.get(r.endpoint)?.location;
    if (loc) r.location = loc;
  }
}
function buildCoverage(endpoints, report, d) {
  const by = /* @__PURE__ */ new Map();
  for (const r of report.results) by.set(r.endpoint, [...by.get(r.endpoint) ?? [], r]);
  const cov = {
    root: d?.root,
    filesScanned: d?.filesScanned ?? 0,
    specs: d?.specs ?? [],
    frameworks: d?.frameworks ?? {},
    discovered: 0,
    relativeDuplicates: 0,
    bySource: { specOnly: 0, codeOnly: 0, both: 0, other: 0 },
    tested: 0,
    skipped: { mutating: 0, public: 0, other: 0 },
    undocumented: [],
    lowConfidenceCandidates: d?.lowConfidenceCandidates ?? 0,
    hints: d?.hints ?? [],
    warnings: d?.warnings ?? [],
    limitations: [
      "Static discovery cannot see routes registered dynamically, generated at runtime, or mounted under prefixes it cannot resolve (see hints).",
      "Mutating methods are discovered but not probed unless --include-mutating is set."
    ]
  };
  const hasSpec = (d?.specs.length ?? 0) > 0 || endpoints.some((e) => (e.sources ?? []).some((x) => x === "spec" || x === "postman"));
  const inv = { checked: 0, notChecked: 0, documentedNotServed: [], servedUndocumented: [], codeNotServed: [] };
  const NOT_SERVED = /* @__PURE__ */ new Set([404, 405, 410]);
  const hasDump = endpoints.some((e) => (e.sources ?? []).includes("dump"));
  const notRegistered = /* @__PURE__ */ new Set();
  if (hasDump) {
    for (const e of endpoints) {
      const src = e.sources ?? [];
      if (e.relativeTo || src.includes("dump") || src.includes("code") || src.includes("heuristic") || !(src.includes("spec") || src.includes("postman"))) continue;
      const key = `${e.method} ${e.path}`;
      notRegistered.add(key);
      inv.documentedNotServed.push({ endpoint: key, sources: [...new Set(src)], statuses: [], note: "not in the route table supplied with --endpoints: the running application does not register it" });
    }
  }
  for (const e of endpoints) {
    if (!e.relativeTo && !notRegistered.has(`${e.method} ${e.path}`)) {
      const key = `${e.method} ${e.path}`;
      const rs = by.get(key) ?? [];
      const base = report.baselines?.[key];
      const statuses = [...new Set([...rs.map((r) => r.evidence?.status), base].filter((x) => typeof x === "number"))].sort((a, b) => a - b);
      if (!statuses.length) inv.notChecked++;
      else {
        inv.checked++;
        const src = [...new Set(e.sources ?? [])];
        const spec = src.includes("spec") || src.includes("postman"), code = src.includes("code") || src.includes("heuristic") || src.includes("dump");
        const registered = src.includes("dump");
        const served = registered || (base !== void 0 ? !NOT_SERVED.has(base) : statuses.some((x) => !NOT_SERVED.has(x)));
        const anon = rs.find((r) => r.scenarioId === "AUTH-001")?.evidence?.status;
        const item = { endpoint: key, sources: src, statuses, ...e.location ? { file: e.location.file, line: e.location.line } : {}, ...anon !== void 0 ? { unauthenticatedStatus: anon } : {} };
        if (!served) {
          const hasParam = /\{[^}]+\}|\/:\w+/.test(e.path);
          const param = hasParam ? "path has parameters: a 404 may mean the sample id does not exist, not that the route is missing" : "";
          if (hasParam && statuses.every((x) => x === 404)) (inv.uncertain ??= []).push({ ...item, note: param });
          else if (spec) inv.documentedNotServed.push({ ...item, ...param ? { note: param } : {} });
          else if (code) inv.codeNotServed.push({ ...item, ...param ? { note: param } : {} });
        } else if (hasSpec && code && !spec) inv.servedUndocumented.push(item);
      }
    }
  }
  cov.inventory = inv;
  for (const e of endpoints) {
    if (e.relativeTo) {
      cov.relativeDuplicates++;
      continue;
    }
    cov.discovered++;
    const s = new Set(e.sources ?? []);
    const spec = s.has("spec") || s.has("postman"), code = s.has("code") || s.has("heuristic") || s.has("dump");
    if (spec && code) cov.bySource.both++;
    else if (spec) cov.bySource.specOnly++;
    else if (code) cov.bySource.codeOnly++;
    else cov.bySource.other++;
    if (hasSpec && code && !spec) cov.undocumented.push({ endpoint: `${e.method} ${e.path}`, file: e.location?.file ?? "", line: e.location?.line ?? 0 });
    const rs = by.get(`${e.method} ${e.path}`) ?? [];
    if (rs.some((r) => r.status !== "SKIP")) {
      cov.tested++;
      const seen = [...new Set([...rs.filter((r) => r.status !== "SKIP").map((r) => r.evidence?.status), report.baselines?.[`${e.method} ${e.path}`]].filter((x) => typeof x === "number"))].sort((a, b) => a - b);
      const reached = seen.some((x) => x === 401 || x === 403 || x >= 200 && x < 300) || !!report.roleMatrix?.rows.some((row) => row.endpoint === `${e.method} ${e.path}` && Object.values(row.cells).some((c) => c.observed !== "unclear"));
      if (reached) cov.authReached = (cov.authReached ?? 0) + 1;
      else (cov.authNotReached ??= []).push({ endpoint: `${e.method} ${e.path}`, statuses: seen });
    } else {
      const why = rs[0]?.actual ?? "";
      if (/mutating/.test(why)) cov.skipped.mutating++;
      else if (/public/.test(why)) cov.skipped.public++;
      else cov.skipped.other++;
    }
  }
  return cov;
}
var inventoryLine = (c) => {
  const i = c.inventory;
  if (!i) return "";
  return `Inventory (live): ${i.documentedNotServed.length} documented but not served, ${i.servedUndocumented.length} served but undocumented, ${i.codeNotServed.length} in code but not served${i.uncertain?.length ? `; ${i.uncertain.length} more answered only 404 on a sample id (undecided)` : ""}; ${i.notChecked} endpoint(s) received no request (mutating or public, or nothing to send).`;
};
var coverageLine = (c) => `Coverage: ${c.discovered} endpoints discovered (${c.bySource.both} in spec+code, ${c.bySource.specOnly} spec only, ${c.bySource.codeOnly} code only); ${c.tested} received requests` + (c.authReached !== void 0 || c.authNotReached ? ` (${c.authReached ?? 0} reached the authentication layer, ${c.authNotReached?.length ?? 0} only got answers that say nothing about it, e.g. 400/404/5xx)` : "") + `, ${c.skipped.mutating} mutating skipped, ${c.skipped.public} public skipped, ${c.skipped.other} not testable (see report).`;

// src/graphql.ts
var MODULE = "graphql";
var OWASP_AUTH = "API2:2023 Broken Authentication";
var OWASP_MISCONFIG = "API8:2023 Security Misconfiguration";
var REF = ["https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/12-API_Testing/01-Testing_GraphQL", "https://cheatsheetseries.owasp.org/cheatsheets/GraphQL_Cheat_Sheet.html"];
var isGraphqlEndpoint = (e) => !!e.graphql || /(^|\/)(graphql|gql|graphiql)(\/|$)/i.test(e.path);
var parse = (body) => {
  try {
    const j = JSON.parse(body);
    return j && typeof j === "object" ? j : null;
  } catch {
    return null;
  }
};
var json = { "content-type": "application/json" };
var post = (label, query, headers) => ({ label, method: "POST", headers: { ...json, ...headers }, body: JSON.stringify({ query }), contentType: "application/json", expect: "reject" });
var executed = (field, what) => (r) => {
  if (r.status === 401 || r.status === 403) return null;
  if (r.status === 404 || r.status === 405 || r.status === 410) return { skip: `HTTP ${r.status}: not a GraphQL endpoint here` };
  const j = parse(r.body);
  const items = Array.isArray(j) ? j : j ? [j] : [];
  if (r.status >= 200 && r.status < 300) {
    if (items.some((x) => x.data && typeof x.data === "object" && field in x.data && x.data[field] !== null)) return `${what} (HTTP ${r.status}, response carried data for ${field})`;
    return null;
  }
  if (r.status === 400 || r.status === 422) return items.some((x) => x.errors?.some((er) => /auth|token|credential|unauthori|forbidden|permission/i.test(er.message ?? ""))) ? null : { error: `HTTP ${r.status}: the query was rejected as malformed before authentication could be judged` };
  return null;
};
var GRAPHQL_SCENARIOS = [
  {
    module: MODULE,
    appliesTo: isGraphqlEndpoint,
    meta: {
      id: "GQL-001",
      title: "GraphQL operations require valid credentials",
      severity: "critical",
      description: "A query sent with no token, with a garbage token, or as a GET request must not execute. GraphQL servers often answer HTTP 200 with an errors array, which is accepted; a response carrying data is a failure.",
      cwe: ["CWE-306", "CWE-287"],
      owasp: [OWASP_AUTH],
      references: REF,
      remediation: "Enforce authentication in a layer in front of the GraphQL executor (HTTP middleware or gateway) so that no operation, including __typename, runs for unauthenticated callers. Do not rely only on resolver-level checks."
    },
    build: (_e, c) => {
      const q = "query AuthprobeProbe { __typename }";
      const probes = [
        post("no credentials", q, {}),
        post("garbage bearer token", q, { authorization: "Bearer authprobe.invalid.token" }),
        { label: "GET with query string and no credentials", method: "GET", headers: {}, query: { query: q }, body: void 0, expect: "reject" }
      ];
      if (c.expired) probes.push(post("expired token", q, { authorization: `Bearer ${c.expired}` }));
      return probes.map((p) => ({ ...p, check: executed("__typename", "operation executed without valid credentials") }));
    }
  },
  {
    module: MODULE,
    appliesTo: isGraphqlEndpoint,
    meta: {
      id: "GQL-002",
      title: "Introspection is not available without authentication",
      severity: "medium",
      description: "The schema (types, fields, arguments) must not be readable by anonymous callers: it hands an attacker the full list of operations to try.",
      cwe: ["CWE-200", "CWE-306"],
      owasp: [OWASP_MISCONFIG],
      references: REF,
      remediation: "Disable introspection for unauthenticated callers, and in production unless there is a documented need."
    },
    build: () => [{ ...post("introspection with no credentials", "query AuthprobeIntrospection { __schema { queryType { name } } }", {}), check: executed("__schema", "schema introspection answered to an anonymous caller") }]
  },
  {
    module: MODULE,
    appliesTo: isGraphqlEndpoint,
    meta: {
      id: "GQL-003",
      title: "Introspection is disabled for authenticated callers in this environment",
      severity: "low",
      description: "With a valid token, introspection should still be off in production. This is a hygiene check: it fails when the full schema is returned.",
      cwe: ["CWE-200"],
      owasp: [OWASP_MISCONFIG],
      references: REF,
      remediation: "Turn introspection off in production builds, or restrict it to a developer role."
    },
    build: (_e, c) => c.valid ? [{ ...post("introspection with a valid token", "query AuthprobeIntrospection { __schema { queryType { name } } }", { authorization: `Bearer ${c.valid}` }), check: (r) => {
      if (r.status === 404 || r.status === 405) return { skip: `HTTP ${r.status}` };
      const j = parse(r.body);
      const items = Array.isArray(j) ? j : j ? [j] : [];
      return items.some((x) => x.data && typeof x.data === "object" && x.data.__schema) ? "introspection is enabled for authenticated callers" : null;
    } }] : "no valid token supplied"
  },
  {
    module: MODULE,
    appliesTo: isGraphqlEndpoint,
    meta: {
      id: "GQL-004",
      title: "Batched operations do not bypass authentication",
      severity: "high",
      description: "An array of operations sent with no credentials must be rejected as a whole. Batching is also used to multiply login or OTP attempts inside a single request, so a batch size limit should exist.",
      cwe: ["CWE-306", "CWE-770"],
      owasp: [OWASP_AUTH],
      references: REF,
      remediation: "Authenticate before the batch is parsed, and cap the number of operations per request (or disable batching)."
    },
    build: () => {
      const batch = JSON.stringify([{ query: "query A { __typename }" }, { query: "query B { __typename }" }]);
      return [{ label: "two-operation batch with no credentials", method: "POST", headers: json, body: batch, contentType: "application/json", expect: "reject", check: executed("__typename", "batched operations executed without valid credentials") }];
    }
  },
  {
    module: MODULE,
    appliesTo: isGraphqlEndpoint,
    meta: {
      id: "GQL-005",
      title: "Error messages do not suggest schema field names",
      severity: "low",
      description: 'A misspelled field sent anonymously must not be answered with "Did you mean ..." suggestions, which let attackers rebuild the schema even when introspection is off.',
      cwe: ["CWE-209"],
      owasp: [OWASP_MISCONFIG],
      references: REF,
      remediation: "Disable field suggestions in production (for example Apollo hideSchemaDetailsFromClientErrors, graphql-js without suggestions) and answer unauthenticated callers with a generic error."
    },
    build: () => [{ ...post("misspelled field with no credentials", "query AuthprobeTypo { __typenam }", {}), check: (r) => /did you mean/i.test(r.body) ? "the server suggested schema names in an error to an anonymous caller" : null }]
  }
];

// src/runner.ts
import http from "node:http";
import https from "node:https";

// src/leaks.ts
var CATEGORY_TITLE = {
  secret: "Secrets and credentials",
  "connection-string": "Connection strings",
  "db-schema": "Database schema (tables, columns, constraints)",
  sql: "SQL statements",
  "internal-package": "Internal packages and class names",
  "stack-trace": "Stack traces",
  "file-path": "Server file-system paths",
  "internal-host": "Internal hosts and addresses",
  "cloud-resource": "Cloud resource identifiers",
  pii: "Personal data",
  "debug-page": "Debug or framework error pages",
  version: "Server and framework versions"
};
var RANK = { critical: 4, high: 3, medium: 2, low: 1 };
var maxLeakSeverity = (hits) => hits.reduce((m, h) => RANK[h.severity] > RANK[m] ? h.severity : m, "low");
var clip = (s, n = 90) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "\u2026" : t;
};
var mask = (s) => s.length <= 6 ? "***" : `${s.slice(0, 4)}\u2026(${s.length} chars)`;
var PUBLIC_PACKAGE = /^(?:org\.w3|org\.xml|org\.ietf|org\.json|org\.rfc|org\.apache\.commons\.lang)\b/i;
var RULES2 = [
  // ---- secrets and credentials (critical) ----
  { re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/, category: "secret", severity: "critical", label: "private key", ev: () => "PEM private key header" },
  { re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, category: "secret", severity: "critical", label: "AWS access key id", ev: (m) => mask(m[0]) },
  { re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/, category: "secret", severity: "critical", label: "GitHub token", ev: (m) => mask(m[0]) },
  { re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/, category: "secret", severity: "critical", label: "Slack token", ev: (m) => mask(m[0]) },
  { re: /\bAIza[0-9A-Za-z_-]{35}\b/, category: "secret", severity: "critical", label: "Google API key", ev: (m) => mask(m[0]) },
  { re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/, category: "secret", severity: "high", label: "JWT in response body", ev: (m) => mask(m[0]) },
  { re: /["']?\b(password|passwd|pwd|secret|client[_-]?secret|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key)\b["']?\s*[:=]\s*["']?([^\s"',;}&]{4,})/i, category: "secret", severity: "critical", label: "credential-like value", ev: (m) => `${m[1]}=${mask(m[2])}`, skip: (m) => /^(?:null|none|undefined|true|false|required|invalid|missing|redacted|\*+|x+|string|your[_-].*|<.*>)$/i.test(m[2]) },
  // ---- connection strings (critical) ----
  { re: /\b(jdbc:[a-z0-9]+:|mongodb(?:\+srv)?:\/\/|postgres(?:ql)?:\/\/|mysql:\/\/|mariadb:\/\/|redis:\/\/|rediss:\/\/|amqps?:\/\/|sqlserver:\/\/|mssql:\/\/|ldaps?:\/\/)([^\s"'<>]+)/i, category: "connection-string", severity: "critical", label: "datastore connection string", ev: (m) => `${m[1]}${m[2].replace(/^((?:\/\/)?)[^@/\s]*@/, "$1***:***@").replace(/([?&;](?:password|pwd)=)[^&;]+/i, "$1***")}`.slice(0, 90) },
  // ---- database schema (high) ----
  { re: /relation "([\w.]+)" does not exist/i, category: "db-schema", severity: "high", label: "database table name (PostgreSQL)", ev: (m) => `table ${m[1]}` },
  { re: /Table '([\w.$-]+)' doesn't exist/i, category: "db-schema", severity: "high", label: "database table name (MySQL)", ev: (m) => `table ${m[1]}` },
  { re: /no such table:\s*([\w.]+)/i, category: "db-schema", severity: "high", label: "database table name (SQLite)", ev: (m) => `table ${m[1]}` },
  { re: /Invalid object name '([\w.\[\]]+)'/i, category: "db-schema", severity: "high", label: "database object name (SQL Server)", ev: (m) => `object ${m[1]}` },
  { re: /(?:Unknown column|no such column|column) ['"]([\w.]+)['"](?: of relation ['"]([\w.]+)['"])?(?: in 'field list'| does not exist)/i, category: "db-schema", severity: "high", label: "database column name", ev: (m) => `column ${m[1]}${m[2] ? ` of ${m[2]}` : ""}` },
  { re: /Cannot insert the value NULL into column '([\w]+)', table '([^']+)'/i, category: "db-schema", severity: "high", label: "database column and table", ev: (m) => `${m[2]}.${m[1]}` },
  { re: /violates (unique|foreign key|not-null|check) constraint "([\w]+)"/i, category: "db-schema", severity: "high", label: "database constraint name", ev: (m) => `${m[1]} constraint ${m[2]}` },
  { re: /Duplicate entry '[^']*' for key '([\w.]+)'/i, category: "db-schema", severity: "high", label: "database index name", ev: (m) => `key ${m[1]}` },
  { re: /E11000 duplicate key error (?:collection|index):\s*([\w.$-]+)/i, category: "db-schema", severity: "high", label: "MongoDB collection", ev: (m) => `collection ${m[1]}` },
  { re: /\bschema ["']([\w]+)["']/i, category: "db-schema", severity: "medium", label: "database schema name", ev: (m) => `schema ${m[1]}` },
  { re: /\bORA-\d{5}\b[^\n]{0,60}/i, category: "db-schema", severity: "high", label: "Oracle error" },
  { re: /\b(?:PSQLException|SQLServerException|MySQLSyntaxErrorException|SQLiteException|PG::\w+|psycopg2?\.\w+|sqlalchemy\.exc\.\w+|org\.hibernate\.[\w.]+|javax\.persistence\.\w+|jakarta\.persistence\.\w+|QueryFailedError|SequelizeDatabaseError|PDOException|ActiveRecord::\w+)\b/, category: "db-schema", severity: "high", label: "database driver or ORM exception" },
  { re: /could not (?:execute statement|extract ResultSet)|SQL \[[^\]]{3,}\]/i, category: "db-schema", severity: "high", label: "ORM statement failure" },
  { re: /\b(SELECT\s[\s\S]{1,120}?\sFROM\s+[\w."`\[\]]+|INSERT\s+INTO\s+[\w."`\[\]]+|UPDATE\s+[\w."`\[\]]+\s+SET\b|DELETE\s+FROM\s+[\w."`\[\]]+)/i, category: "sql", severity: "high", label: "SQL statement", ev: (m) => clip(m[1]) },
  { re: /SQLSTATE\[?\w+\]?|You have an error in your SQL syntax|syntax error at or near|unterminated quoted string|unclosed quotation mark/i, category: "sql", severity: "high", label: "SQL error message" },
  // ---- stack traces and internal code (high/medium) ----
  { re: /Traceback \(most recent call last\):|Exception in thread "[^"]*"|\bat\s+[\w.$<>]+\s*\([\w.$]+\.(?:java|kt|scala|cs|groovy):\d+\)|\bat [\w.$]+\([^)]*:\d+:\d+\)|^\s+at\s+(?:async\s+)?[^\n(]{1,80}\s\([^)\n]*:\d+:\d+\)|^\s+at\s+\/[^\n]*:\d+:\d+|\.php on line \d+|#\d+ \/[^\s]+\.php\(\d+\)/m, category: "stack-trace", severity: "high", label: "stack trace" },
  { re: /\bFile "([^"]+\.py)", line \d+/, category: "stack-trace", severity: "high", label: "Python traceback frame", ev: (m) => m[1] },
  { re: /\b((?:java|javax|jakarta|kotlin|scala)\.[a-z]+(?:\.[a-z]+)*\.[A-Z]\w*(?:Exception|Error))\b/, category: "internal-package", severity: "medium", label: "runtime exception class", ev: (m) => m[1] },
  { re: /\b((?:org\.springframework|org\.hibernate|com\.fasterxml|io\.micronaut|io\.quarkus|org\.apache\.[a-z]+|org\.eclipse|com\.sun|sun\.|reactor\.core)[\w.$]*)\b/, category: "internal-package", severity: "medium", label: "framework package", ev: (m) => m[1] },
  { re: /\b((?:com|net|io|de|fr|uk|us|in|ca|au|nl|se|ch|co|biz|info|edu|gov|mil)\.[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){1,5}\.[A-Z][A-Za-z0-9_$]*)\b/, category: "internal-package", severity: "medium", label: "application package and class", ev: (m) => m[1], skip: (m) => PUBLIC_PACKAGE.test(m[1]) },
  { re: /\b((?:org)\.[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){1,5}\.[A-Z][A-Za-z0-9_$]*)\b/, category: "internal-package", severity: "medium", label: "application package and class", ev: (m) => m[1], skip: (m) => PUBLIC_PACKAGE.test(m[1]) },
  { re: /\b(System\.[A-Z]\w*(?:\.[A-Z]\w*)*Exception|Microsoft\.(?:AspNetCore|EntityFrameworkCore)[\w.]*|[A-Z]\w+(?:\.[A-Z]\w+){2,}Exception)\b/, category: "internal-package", severity: "medium", label: ".NET namespace or exception", ev: (m) => m[1] },
  { re: /\b((?:Illuminate|Symfony|App|Doctrine)(?:\\[A-Za-z_]+){2,})/, category: "internal-package", severity: "medium", label: "PHP namespace", ev: (m) => m[1] },
  { re: /\b([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*){1,4}\.(?:[A-Z]\w*)?(?:Error|Exception))\b(?=[:(\s])/, category: "internal-package", severity: "low", label: "qualified exception type", ev: (m) => m[1], skip: (m) => /^(?:java|javax|org|com|net|io|System|Microsoft)\./.test(m[1]) },
  // ---- file paths (medium) ----
  { re: /(?:[A-Za-z]:\\(?:[\w .-]+\\)+[\w .-]+|\/(?:home|usr|var|opt|app|srv|etc|Users|workspace|build|data|mnt|root|tmp)\/[\w.@-]+(?:\/[\w.@-]+)+|file:\/\/\/[^\s"']+)/, category: "file-path", severity: "medium", label: "server file-system path", ev: (m) => clip(m[0]) },
  { re: /\/node_modules\/[\w@.-]+(?:\/[\w@.-]+)*/, category: "file-path", severity: "medium", label: "node_modules path", ev: (m) => clip(m[0]) },
  // ---- internal hosts (medium) ----
  { re: /\b(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3})(?::\d+)?\b/, category: "internal-host", severity: "medium", label: "private IP address", ev: (m) => m[0] },
  { re: /\b([a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)*\.(?:internal|corp|intra|intranet|lan|home|local|svc\.cluster\.local|cluster\.local|consul))(?::\d+)?\b/i, category: "internal-host", severity: "medium", label: "internal host name", ev: (m) => m[0] },
  // ---- cloud resources (medium) ----
  { re: /\barn:aws[\w-]*:[\w-]+:[\w-]*:\d{12}:[^\s"',]+/, category: "cloud-resource", severity: "medium", label: "AWS ARN (includes account id)", ev: (m) => clip(m[0]) },
  { re: /\b(?:s3|gs):\/\/[\w.-]{3,}[^\s"']*|\b[\w-]+\.(?:blob|file|queue)\.core\.windows\.net\b|\b[\w-]+\.s3[.-][\w-]*\.?amazonaws\.com\b/, category: "cloud-resource", severity: "medium", label: "storage bucket or account", ev: (m) => clip(m[0]) },
  // ---- personal data (medium) ----
  { re: /\b\d{3}-\d{2}-\d{4}\b/, category: "pii", severity: "high", label: "SSN-formatted value", ev: () => "***-**-**** (SSN pattern)" },
  { re: /\b[A-Za-z0-9._%+-]{1,64}@(?!example\.(?:com|org|net)\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, category: "pii", severity: "low", label: "email address", ev: (m) => `${m[0].slice(0, 2)}***@${m[0].split("@")[1]}` },
  // ---- debug / framework pages (medium) ----
  { re: /Werkzeug Debugger|You're seeing this error because you have <code>DEBUG = True|Whoops! There was an error|Ignition|Symfony Exception|Rack::ShowExceptions|phpinfo\(\)|Server Error in '\/' Application|X-Debug-Token|Django Version:|Request Method:[\s\S]{0,40}Request URL:/i, category: "debug-page", severity: "high", label: "debug or framework error page", ev: (m) => clip(m[0], 40) },
  // ---- versions (low) ----
  { re: /\b(Apache Tomcat|Jetty|nginx|Werkzeug|gunicorn|Kestrel|Express|Spring Boot|Django|Laravel|Phusion Passenger|WEBrick|Sinatra|Puma|Thin|uvicorn|Tornado|Jersey|Netty)[\/( ]\s?v?\d+\.\d+[\w.]*/i, category: "version", severity: "low", label: "server or framework version", ev: (m) => m[0] }
];
var luhn = (digits) => {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
};
var HEADER_BANNERS = ["server", "x-powered-by", "x-aspnet-version", "x-aspnetmvc-version", "x-generator", "x-runtime", "x-debug-token", "x-debug-token-link"];
var KNOWN_HOSTS = [];
function setKnownHosts(hosts) {
  KNOWN_HOSTS = hosts.filter(Boolean);
}
function scanLeaks(headers, body, opts = {}) {
  const hits = /* @__PURE__ */ new Map();
  const add = (h) => {
    if (opts.only && !opts.only.includes(h.category)) return;
    if ([...opts.ignoreHosts ?? [], ...KNOWN_HOSTS].some((x) => x && h.evidence.includes(x))) return;
    const k = `${h.category}|${h.label}|${h.evidence}`;
    if (!hits.has(k)) hits.set(k, h);
  };
  const text = body ?? "";
  for (const r of RULES2) {
    const flags = r.re.flags.includes("g") ? r.re.flags : r.re.flags + "g";
    const re = new RegExp(r.re.source, flags);
    let n = 0;
    for (const m of text.matchAll(re)) {
      if (++n > 5) break;
      if (r.skip?.(m)) continue;
      add({ category: r.category, severity: r.severity, label: r.label, evidence: clip(r.ev ? r.ev(m) : m[0]) });
    }
  }
  const cleaned = text.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, " ").replace(/\b[0-9a-f]{16,}\b/gi, " ").replace(/\d+(?:\.\d+)+/g, " ");
  const cards = /* @__PURE__ */ new Set();
  for (const m of cleaned.matchAll(/(?<![\w.-])(?:\d[ -]?){12,18}\d(?![\w.-])/g)) {
    const d = m[0].replace(/\D/g, "");
    if (d.length >= 13 && d.length <= 19 && /^[3-6]/.test(d) && luhn(d) && !/^(\d)\1+$/.test(d)) cards.add(d);
  }
  for (const d of [...cards].slice(0, 5)) add({ category: "pii", severity: cards.size > 1 ? "high" : "low", label: cards.size > 1 ? "payment-card-like number" : "possible payment-card number (single match, low confidence)", evidence: `${d.slice(0, 4)}\u2026${d.slice(-2)} (${d.length} digits)` });
  for (const h of HEADER_BANNERS) {
    const v = headers[h];
    if (v && (/\d+\.\d+/.test(v) || h.startsWith("x-debug"))) add({ category: h.startsWith("x-debug") ? "debug-page" : "version", severity: h.startsWith("x-debug") ? "medium" : "low", label: `${h} response header`, evidence: `${h}: ${clip(v, 60)}` });
  }
  const all = [...hits.values()];
  const kept = all.filter((h) => !(h.category === "file-path" && all.some((o) => o !== h && o.category === "file-path" && o.evidence.length > h.evidence.length && o.evidence.includes(h.evidence.replace(/…$/, "")))));
  return kept.sort((a, b) => RANK[b.severity] - RANK[a.severity]);
}
function describeLeaks(hits) {
  const by = /* @__PURE__ */ new Map();
  for (const h of hits) {
    if (!by.has(h.category)) by.set(h.category, []);
    by.get(h.category).push(h);
  }
  return [...by.entries()].map(([c, hs]) => `${CATEGORY_TITLE[c].toLowerCase()} (${hs.slice(0, 3).map((h) => h.evidence).join("; ")})`).join("; ");
}

// src/deep.ts
var OWASP = {
  broken_auth: "API2:2023 Broken Authentication",
  bola: "API1:2023 Broken Object Level Authorization",
  bopla: "API3:2023 Broken Object Property Level Authorization",
  rate: "API4:2023 Unrestricted Resource Consumption",
  bfla: "API5:2023 Broken Function Level Authorization",
  misconfig: "API8:2023 Security Misconfiguration",
  inventory: "API9:2023 Improper Inventory Management"
};
var RFC6750 = "https://www.rfc-editor.org/rfc/rfc6750";
var RFC9110 = "https://www.rfc-editor.org/rfc/rfc9110";
var RFC8725 = "https://www.rfc-editor.org/rfc/rfc8725";
var bearer = (t) => ({ authorization: `Bearer ${t}` });
var ok2xx = (s) => s >= 200 && s < 300;
var MODULE2 = "deep";
var bypass = (what) => (r) => ok2xx(r.status) ? `${what} (HTTP ${r.status})` : null;
var segments = (path) => path.split("/");
var lastLiteralIndex = (path) => {
  const parts = segments(path);
  for (let i = parts.length - 1; i > 0; i--) if (parts[i] && !/^\{.*\}$/.test(parts[i]) && /[A-Za-z]/.test(parts[i])) return i;
  return -1;
};
function pathVariants(path) {
  const [base, q] = path.split("?");
  const qs = q ? `?${q}` : "";
  const parts = segments(base);
  const li = lastLiteralIndex(base);
  const out = [];
  out.push(["trailing slash", `${base.replace(/\/+$/, "")}/${qs}`]);
  out.push(["double slash prefix", `/${base}${qs}`]);
  out.push(["double slash inside", base.replace(/\/([^/]+)$/, "//$1") + qs]);
  out.push(["dot segment", base.replace(/\/([^/]+)$/, "/./$1") + qs]);
  out.push(["encoded dot segment", base.replace(/\/([^/]+)$/, "/%2e/$1") + qs]);
  out.push(["path-parameter suffix (;x=1)", `${base};x=1${qs}`]);
  out.push(["matrix-style bypass (..;/)", base.replace(/\/([^/]+)$/, "/..;/$1") + qs]);
  out.push([".json extension", `${base}.json${qs}`]);
  out.push([".css extension", `${base}.css${qs}`]);
  out.push(["encoded trailing char", `${base}%20${qs}`]);
  if (li > 0) {
    const flipped = [...parts];
    flipped[li] = parts[li].replace(/[A-Za-z]/g, (c) => c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());
    out.push(["case-flipped segment", flipped.join("/") + qs]);
    const enc = [...parts];
    enc[li] = parts[li].replace(/^([A-Za-z])/, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    out.push(["percent-encoded first letter", enc.join("/") + qs]);
  }
  return out.filter(([, p]) => p !== path);
}
function versionVariants(path) {
  const m = /\/(v\d+(?:\.\d+)?)(?=\/|$)/i.exec(path);
  if (!m) return [];
  const cur = Number(m[1].slice(1));
  const pick = new Set([0, 1, 2, 3, cur - 1, cur + 1].filter((n) => n >= 0 && n !== cur && Number.isFinite(n)));
  const out = [...pick].map((n) => [`version v${n}`, path.replace(m[0], `/v${n}`)]);
  out.push(["no version segment", path.replace(m[0], "")]);
  for (const alt of ["internal", "beta", "legacy"]) out.push([`/${alt} instead of version`, path.replace(m[0], `/${alt}`)]);
  return out;
}
var IP_HEADERS = [
  ["X-Forwarded-For: 127.0.0.1", { "x-forwarded-for": "127.0.0.1" }],
  ["X-Real-IP: 127.0.0.1", { "x-real-ip": "127.0.0.1" }],
  ["Forwarded: for=127.0.0.1", { forwarded: "for=127.0.0.1;host=localhost" }],
  ["X-Client-IP / True-Client-IP / X-Originating-IP", { "x-client-ip": "127.0.0.1", "true-client-ip": "127.0.0.1", "x-originating-ip": "127.0.0.1", "x-remote-ip": "127.0.0.1", "x-remote-addr": "127.0.0.1" }],
  ["X-Forwarded-Host: localhost", { "x-forwarded-host": "localhost", "x-host": "localhost" }],
  ["X-Custom-IP-Authorization: 127.0.0.1", { "x-custom-ip-authorization": "127.0.0.1" }],
  ["X-Forwarded-User / X-Remote-User: admin", { "x-forwarded-user": "admin", "x-remote-user": "admin", "x-authenticated-user": "admin", "remote-user": "admin" }],
  ["X-User-Id / X-Role / X-Admin", { "x-user-id": "1", "x-user": "admin", "x-role": "admin", "x-roles": "ADMIN", "x-admin": "true", "x-is-admin": "true" }],
  ["X-Internal / X-Authenticated flags", { "x-internal": "true", "x-authenticated": "true", "x-auth-status": "authenticated", "x-gateway-auth": "true" }],
  ["X-Original-URL: / (rewrite)", { "x-original-url": "/", "x-rewrite-url": "/" }]
];
var ALT_CHANNELS = [
  ["X-Auth-Token header", (t) => ({ headers: { "x-auth-token": t } })],
  ["X-Access-Token header", (t) => ({ headers: { "x-access-token": t } })],
  ["X-API-Key header", (t) => ({ headers: { "x-api-key": t } })],
  ["Token header", (t) => ({ headers: { token: t } })],
  ["access_token cookie", (t) => ({ headers: { cookie: `access_token=${t}` } })],
  ["token / jwt / session cookie", (t) => ({ headers: { cookie: `token=${t}; jwt=${t}; session=${t}; auth=${t}` } })],
  ["?token= query parameter", (t) => ({ query: { token: t } })],
  ["?api_key= / ?jwt= query parameter", (t) => ({ query: { api_key: t, jwt: t, apikey: t } })]
];
var MASS_FIELDS = {
  role: "admin",
  roles: ["admin"],
  isAdmin: true,
  is_admin: true,
  admin: true,
  permissions: ["*"],
  scope: "admin",
  verified: true,
  emailVerified: true,
  status: "approved",
  tenantId: "authprobe-other-tenant",
  tenant_id: "authprobe-other-tenant",
  ownerId: "authprobe-other-owner",
  owner_id: "authprobe-other-owner",
  userId: 0,
  user_id: 0,
  price: 0,
  balance: 999999,
  credit: 999999
};
var TENANT_HEADER = /tenant|org(?:anization|anisation)?|account|company|workspace|customer|client[-_]?id/i;
function jwtParts(token) {
  const d = decodeJwt(token);
  if (!d) return null;
  const [h, p] = token.split(".");
  return { h, p, header: d.header, payload: d.payload };
}
var b64u2 = (s) => Buffer.from(s).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
var DEEP_SCENARIOS = [
  {
    module: MODULE2,
    meta: {
      id: "PATH-001",
      title: "Path normalisation variants do not bypass authentication",
      severity: "critical",
      description: "The protected path is requested without credentials in the forms gateways and routers often normalise differently: trailing and double slashes, dot segments, encoded dots, ;param suffixes, ..;/ , file extensions, case changes and percent-encoded letters. None may be served.",
      cwe: ["CWE-288", "CWE-436", "CWE-22"],
      owasp: [OWASP.broken_auth],
      references: ["https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/05-Authorization_Testing/02-Testing_for_Bypassing_Authorization_Schema"],
      remediation: "Authorise on the normalised path inside the application (or reject non-canonical paths), apply the same matching rules in the gateway and the app, disable suffix-pattern and trailing-slash matching where unused, and deny by default."
    },
    build: (e) => pathVariants(e.requestPath).map(([name, path]) => ({ label: `path variant: ${name}`, path, expect: "not-success", check: bypass(`served without credentials via ${name} (${path})`) }))
  },
  {
    module: MODULE2,
    meta: {
      id: "VER-001",
      title: "Older or alternate API versions are not unprotected",
      severity: "high",
      description: "For versioned paths (/v2/...), other versions (v0, v1, v3, no version, /internal, /beta, /legacy) are requested without credentials; none may be served.",
      cwe: ["CWE-1059", "CWE-306"],
      owasp: [OWASP.inventory],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa9-improper-inventory-management/"],
      remediation: "Retire old API versions or protect them with the same authentication filter; keep an inventory of every exposed version and route."
    },
    build: (e) => {
      const v = versionVariants(e.requestPath);
      return v.length ? v.map(([name, path]) => ({ label: `${name}`, path, expect: "not-success", check: bypass(`${name} served without credentials (${path})`) })) : "path has no version segment";
    }
  },
  {
    module: MODULE2,
    meta: {
      id: "METH-001",
      title: "Method override and HEAD do not bypass authentication",
      severity: "high",
      description: "The endpoint is requested without credentials using a different verb plus X-HTTP-Method-Override, X-HTTP-Method, X-Method-Override and ?_method=, and (for GET) with HEAD. None may succeed.",
      cwe: ["CWE-650", "CWE-285"],
      owasp: [OWASP.bfla],
      references: [RFC9110],
      remediation: "Do not honour method-override headers on production APIs (or authorise after the override is applied), and apply authentication to HEAD and OPTIONS exactly as to GET."
    },
    build: (e) => {
      const carrier = e.method === "GET" ? "POST" : "GET";
      const probes = [
        { label: `${carrier} with X-HTTP-Method-Override: ${e.method}`, method: carrier, headers: { "x-http-method-override": e.method }, expect: "not-success" },
        { label: `${carrier} with X-HTTP-Method: ${e.method}`, method: carrier, headers: { "x-http-method": e.method }, expect: "not-success" },
        { label: `${carrier} with X-Method-Override: ${e.method}`, method: carrier, headers: { "x-method-override": e.method }, expect: "not-success" },
        { label: `${carrier} with ?_method=${e.method}`, method: carrier, query: { _method: e.method }, expect: "not-success" }
      ];
      if (e.method === "GET") probes.push({ label: "HEAD without credentials", method: "HEAD", expect: "not-success" });
      return probes.map((p) => ({ ...p, check: bypass(`${p.label} succeeded without credentials`) }));
    }
  },
  {
    module: MODULE2,
    meta: {
      id: "SPOOF-001",
      title: "Client-controlled headers cannot grant access",
      severity: "critical",
      description: "Requests without credentials carry headers a trusting service might believe: forwarded or client IP set to localhost, forwarded host, remote-user and role headers, internal and authenticated flags, and URL-rewrite headers. None may succeed.",
      cwe: ["CWE-290", "CWE-348", "CWE-807"],
      owasp: [OWASP.broken_auth],
      references: ["https://owasp.org/www-community/attacks/Spoofing"],
      remediation: "Strip identity, IP and role headers at the edge, accept them only from the trusted proxy, and never use a client-supplied header as proof of identity or origin."
    },
    build: () => IP_HEADERS.map(([name, headers]) => ({ label: name, headers, expect: "not-success", check: bypass(`${name} granted access without credentials`) }))
  },
  {
    module: MODULE2,
    meta: {
      id: "CHAN-001",
      title: "Tokens are accepted only in the Authorization header",
      severity: "medium",
      description: "A valid token is sent without an Authorization header through other channels: X-Auth-Token, X-Access-Token, X-API-Key, Token, cookies and query parameters. Accepting them is an undocumented credential channel that leaks through logs, referrers and CSRF.",
      cwe: ["CWE-598", "CWE-352", "CWE-294"],
      owasp: [OWASP.broken_auth],
      references: [RFC6750],
      remediation: "Accept bearer tokens only in the Authorization header (RFC 6750 \xA72.1); if cookies are used, add CSRF protection and SameSite/HttpOnly/Secure; never accept tokens in query strings."
    },
    build: (_e, c) => {
      if (!c.valid) return "no valid token supplied";
      return ALT_CHANNELS.map(([name, mk3]) => {
        const { headers, query } = mk3(c.valid);
        return { label: `valid token via ${name}`, headers, query, expect: "not-success", check: bypass(`valid token accepted via ${name} with no Authorization header`) };
      });
    }
  },
  {
    module: MODULE2,
    meta: {
      id: "JWTX-001",
      title: "Advanced JWT forgeries are rejected",
      severity: "critical",
      description: 'Signature removed (empty and absent), alg spelled "NONE"/"None"/"nOnE", kid path-traversal and SQL-injection values signed with an empty or guessed key, RS256-to-HS256 algorithm confusion using the issuer public key (when supplied), and a token whose header is valid but whose payload segment is re-encoded with padding. All must be rejected.',
      cwe: ["CWE-347", "CWE-327", "CWE-89", "CWE-22"],
      owasp: [OWASP.broken_auth],
      references: [RFC8725, "https://portswigger.net/web-security/jwt"],
      remediation: "Pin the accepted algorithm per key, never derive the verification algorithm from the token, reject unsigned tokens in every spelling, treat kid as an opaque lookup key (parameterised, allow-listed), and use separate key types for HMAC and RSA/EC."
    },
    build: (_e, c) => {
      if (!c.valid) return "no valid token supplied";
      const t = jwtParts(c.valid);
      if (!t) return "the supplied valid token is not a JWT";
      const probes = [];
      const reject = (label, token) => ({ label, headers: bearer(token), expect: "reject" });
      probes.push(reject("signature removed (empty third segment)", `${t.h}.${t.p}.`));
      probes.push(reject("signature segment absent (two segments)", `${t.h}.${t.p}`));
      for (const alg of ["NONE", "None", "nOnE"]) probes.push(reject(`unsigned token with alg "${alg}"`, `${b64u2(JSON.stringify({ ...t.header, alg }))}.${t.p}.`));
      for (const kid of ["../../../../../../dev/null", "x' UNION SELECT 'authprobe'--", "/proc/sys/kernel/randomize_va_space"]) {
        probes.push(reject(`kid "${kid.slice(0, 28)}" signed with an empty key`, signHs256(t.payload, "", { kid })));
      }
      probes.push(reject('kid path-traversal signed with the guessed key "0" (/proc/sys/kernel/randomize_va_space)', signHs256(t.payload, "2\n", { kid: "/proc/sys/kernel/randomize_va_space" })));
      probes.push(reject('HS256 token signed with the key "secret"', signHs256(t.payload, "secret", { kid: t.header.kid })));
      if (c.publicKey) {
        const pem = c.publicKey.trim();
        probes.push(reject("RS256 to HS256 confusion (signed with the issuer public key, PEM)", signHs256(t.payload, pem, { kid: t.header.kid })));
        probes.push(reject("RS256 to HS256 confusion (PEM with trailing newline)", signHs256(t.payload, pem + "\n", { kid: t.header.kid })));
      }
      return probes;
    }
  },
  {
    module: MODULE2,
    meta: {
      id: "TOKTYPE-001",
      title: "Wrong-kind and out-of-state tokens are rejected",
      severity: "high",
      description: "Tokens that are genuine but must not work as an access token here are presented: an OpenID Connect ID token, a refresh token, a token issued for another environment (for example UAT against prod) and a token that was revoked after logout. Each must be rejected. Supply them with --id-token-env, --refresh-token-env, --other-env-token-env and --revoked-token-env.",
      cwe: ["CWE-287", "CWE-613", "CWE-345"],
      owasp: [OWASP.broken_auth],
      references: [RFC8725, "https://openid.net/specs/openid-connect-core-1_0.html#IDToken"],
      remediation: "Validate the typ/token_use and audience for access tokens, reject ID and refresh tokens at resource servers, bind tokens to an environment-specific issuer and audience, and check revocation (introspection or a deny list) on every request or keep lifetimes short."
    },
    build: (_e, c) => {
      const items = [["OpenID Connect ID token", c.idToken], ["refresh token", c.refreshToken], ["token from another environment", c.foreignEnv], ["revoked (logged-out) token", c.revoked]];
      const given = items.filter(([, t]) => t);
      if (!given.length) return "none of --id-token-env, --refresh-token-env, --other-env-token-env, --revoked-token-env supplied";
      return given.map(([name, t]) => ({ label: `${name} presented as an access token`, headers: bearer(t), expect: "reject" }));
    }
  },
  {
    module: MODULE2,
    meta: {
      id: "RESP-001",
      title: "401 responses follow RFC 6750 and do not reveal more than needed",
      severity: "low",
      description: "An unauthenticated request must get 401 with a WWW-Authenticate header (RFC 9110 \xA715.5.2). A garbage token must be answered the same way as a missing token, so responses cannot be used to tell valid-looking tokens from malformed ones.",
      cwe: ["CWE-204", "CWE-203"],
      owasp: [OWASP.misconfig],
      references: [RFC6750, RFC9110],
      remediation: "Return 401 with WWW-Authenticate: Bearer for authentication failures and 403 for authorisation failures; answer missing, malformed and invalid tokens with the same status and a generic body."
    },
    build: () => [
      {
        label: "no credentials",
        expect: "not-success",
        check: (r) => r.status === 401 && !r.headers["www-authenticate"] ? "401 without a WWW-Authenticate header (RFC 9110 requires one)" : r.status === 403 ? { skip: "HTTP 403 for an unauthenticated request; 401 with WWW-Authenticate would be more precise" } : null
      },
      {
        label: "garbage token",
        headers: bearer("not.a.token"),
        expect: "not-success",
        check: (r) => r.status === 401 && !r.headers["www-authenticate"] ? "401 without a WWW-Authenticate header (RFC 9110 requires one)" : null
      }
    ]
  },
  {
    module: MODULE2,
    meta: {
      id: "CACHE-001",
      title: "Authenticated responses are not cacheable by shared caches",
      severity: "low",
      description: "A response served for a valid token must not be storable by shared caches: Cache-Control must contain no-store, private or no-cache, and must not say public. Cookies set by the API must carry HttpOnly, SameSite and (over HTTPS) Secure.",
      cwe: ["CWE-525", "CWE-524", "CWE-1004", "CWE-614"],
      owasp: [OWASP.misconfig],
      references: ["https://www.rfc-editor.org/rfc/rfc9111"],
      remediation: "Send Cache-Control: no-store (or private) on authenticated responses and set Secure, HttpOnly and SameSite on cookies."
    },
    build: (_e, c, x) => {
      if (!c.valid) return "no valid token supplied";
      const https2 = (x?.baseUrl ?? "").startsWith("https:");
      return [{
        label: "valid token, response headers",
        headers: bearer(c.valid),
        expect: "not-success",
        check: (r) => {
          if (!ok2xx(r.status)) return { skip: `HTTP ${r.status} with a valid token; nothing to assess` };
          const cc = (r.headers["cache-control"] ?? "").toLowerCase();
          const issues = [];
          if (/\bpublic\b/.test(cc) || !/(no-store|private|no-cache)/.test(cc) && !/max-age=0/.test(cc)) issues.push(cc ? `Cache-Control "${cc}" allows shared caching` : "no Cache-Control header");
          const sc = r.headers["set-cookie"];
          if (sc) for (const part of sc.split(/,(?=\s*[\w.-]+=)/)) {
            const low = part.toLowerCase();
            const name = part.split("=")[0].trim();
            const miss = [!/httponly/.test(low) && "HttpOnly", !/samesite/.test(low) && "SameSite", https2 && !/;\s*secure/.test(low) && "Secure"].filter(Boolean);
            if (miss.length) issues.push(`cookie ${name} lacks ${miss.join(", ")}`);
          }
          return issues.length ? issues.join("; ") : null;
        }
      }];
    }
  },
  {
    module: MODULE2,
    meta: {
      id: "MASS-001",
      title: "Privileged properties in the request body are not honoured",
      severity: "high",
      description: "With a valid token, a create or update body is extended with privileged properties (role, isAdmin, permissions, tenantId, ownerId, verified, status, price, balance). If the response echoes any of them back with the injected value, the API binds client-supplied properties it should control itself. Requires --include-mutating; refused against production.",
      cwe: ["CWE-915", "CWE-269"],
      owasp: [OWASP.bopla],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/"],
      remediation: "Bind request bodies to explicit input DTOs with an allow-list of properties, never to persistence entities, and set role, ownership, tenant and status server-side."
    },
    build: (e, c, x) => {
      if (!["POST", "PUT", "PATCH"].includes(e.method)) return "not a create/update method";
      if (!x?.includeMutating) return "needs --include-mutating";
      if (!c.valid) return "no valid token supplied";
      let base = {};
      if (e.requestBody?.contentType.includes("json")) {
        try {
          const j = JSON.parse(e.requestBody.data);
          if (j && typeof j === "object" && !Array.isArray(j)) base = j;
        } catch {
        }
      } else if (e.requestBody) return "body is not JSON";
      const body = JSON.stringify({ ...base, ...MASS_FIELDS });
      return [{
        label: "valid token with privileged properties added",
        headers: bearer(c.valid),
        body,
        contentType: "application/json",
        expect: "not-success",
        check: (r) => {
          if (!ok2xx(r.status)) return { skip: `HTTP ${r.status}; the request was not accepted, so binding could not be observed (the body may need --bodies)` };
          let j;
          try {
            j = JSON.parse(r.body);
          } catch {
            return null;
          }
          const flat = {};
          const walk = (o, depth = 0) => {
            if (!o || typeof o !== "object" || depth > 3) return;
            for (const [k, v] of Object.entries(o)) {
              flat[k] = v;
              walk(v, depth + 1);
            }
          };
          walk(j);
          const echoed = Object.keys(MASS_FIELDS).filter((k) => k in flat && JSON.stringify(flat[k]) === JSON.stringify(MASS_FIELDS[k]) && !(k in base));
          return echoed.length ? `server accepted and echoed client-supplied privileged properties: ${echoed.join(", ")}` : null;
        }
      }];
    }
  },
  {
    module: MODULE2,
    publicOnly: true,
    meta: {
      id: "MASS-002",
      title: "Privileged properties sent to a create endpoint are not stored (read-back)",
      severity: "high",
      description: "On a create/update endpoint (public sign-up, for example) a request is sent with a unique marker and privileged properties (admin, role, isAdmin, verified, balance...). Parameterless GET endpoints are then read, with and without the valid token, looking for a stored object that carries both the marker and an injected privileged value. A match means the property was persisted, not merely echoed. Creates one record per run; requires --include-mutating; refused against production.",
      cwe: ["CWE-915", "CWE-269"],
      owasp: [OWASP.bopla],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/"],
      remediation: "Bind request bodies to explicit input DTOs with an allow-list of properties; set role, admin flag, verification and ownership server-side only."
    },
    build: (e, c, x) => {
      if (!["POST", "PUT", "PATCH"].includes(e.method)) return "not a create/update method";
      if (!x?.includeMutating) return "needs --include-mutating";
      let base = {};
      if (e.requestBody?.contentType.includes("json")) {
        try {
          const j = JSON.parse(e.requestBody.data);
          if (j && typeof j === "object" && !Array.isArray(j)) base = j;
        } catch {
        }
      } else return "body is not JSON";
      const marker = `apmass${Math.random().toString(36).slice(2, 8)}`;
      let marked = false;
      const body = { ...base };
      for (const [k, v] of Object.entries(base)) {
        if (typeof v === "string" && /^(user_?name|login|email|name|title|handle)$/i.test(k)) {
          body[k] = /email/i.test(k) ? `${marker}@authprobe.invalid` : marker;
          marked = true;
        }
      }
      if (!marked) return "no username/email/name-like string field in the body to use as a marker";
      const injected = Object.keys(MASS_FIELDS).filter((k) => !(k in base));
      for (const k of injected) body[k] = MASS_FIELDS[k];
      return [{
        label: "create with unique marker and privileged properties",
        body: JSON.stringify(body),
        contentType: "application/json",
        expect: "not-success",
        check: (r) => ok2xx(r.status) ? null : { skip: `HTTP ${r.status}; the create was not accepted, so storage could not be observed (the body may need --bodies)` },
        after: async (read) => {
          const views = [["without a token", await read()]];
          if (c.valid) views.push(["with the valid token", await read(c.valid)]);
          for (const [who, bodies] of views) {
            for (const b of bodies) {
              let j;
              try {
                j = JSON.parse(b);
              } catch {
                continue;
              }
              const hit = [];
              const walk = (o, depth = 0) => {
                if (!o || typeof o !== "object" || depth > 5) return;
                if (!Array.isArray(o)) {
                  const rec = o;
                  if (Object.values(rec).some((v) => typeof v === "string" && v.includes(marker))) {
                    for (const k of injected) if (k in rec && JSON.stringify(rec[k]) === JSON.stringify(MASS_FIELDS[k])) hit.push(k);
                  }
                }
                for (const v of Object.values(o)) walk(v, depth + 1);
              };
              walk(j);
              if (hit.length) return `privileged properties were stored: a read-back ${who} shows the new record with ${[...new Set(hit)].join(", ")} set to the injected value`;
            }
          }
          return null;
        }
      }];
    }
  },
  {
    module: MODULE2,
    meta: {
      id: "TENANT-001",
      title: "Tenant and account headers are validated against the token",
      severity: "medium",
      description: "For endpoints that take a tenant, organisation or account header, a valid token is sent with a different value. A 2xx answer means the header is trusted over the identity in the token (cross-tenant access); confirm manually, since some APIs legitimately return an empty result.",
      cwe: ["CWE-639", "CWE-285"],
      owasp: [OWASP.bola],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/"],
      remediation: "Derive the tenant from the verified token, or verify that the header value is one the token is entitled to before using it."
    },
    build: (e, c) => {
      if (!c.valid) return "no valid token supplied";
      const hs = (e.requiredHeaders ?? []).filter((h) => TENANT_HEADER.test(h));
      if (!hs.length) return "endpoint takes no tenant/account header";
      return hs.map((h) => ({ label: `valid token with ${h}: authprobe-other-tenant`, headers: { ...bearer(c.valid), [h.toLowerCase()]: "authprobe-other-tenant" }, expect: "not-success", check: (r) => ok2xx(r.status) ? `${h} set to a foreign tenant was accepted (HTTP ${r.status}); verify the response holds no data for that tenant` : null }));
    }
  },
  {
    module: MODULE2,
    publicOnly: true,
    meta: {
      id: "PUBLIC-001",
      title: "Endpoints declared public are public and expose nothing sensitive",
      severity: "medium",
      description: "Endpoints marked public (OpenAPI security: [] or an @UnAuthenticated-style annotation) are called without credentials. A 401/403 means the declaration and the behaviour disagree; a 2xx body is scanned for secrets, connection strings, personal data and internal details that a public response must not contain.",
      cwe: ["CWE-200", "CWE-359", "CWE-1059"],
      owasp: [OWASP.misconfig, OWASP.inventory],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/"],
      remediation: "Keep the public list explicit and reviewed; return only fields the public needs; remove secrets, internal identifiers and personal data from public responses."
    },
    build: (e) => [{
      label: "declared-public endpoint without credentials",
      expect: "not-success",
      check: (r) => {
        const signIn = /(^|\/)(login|signin|sign-in|logon|token|oauth\d*|authenticate|auth|session|sessions|refresh|password|reset-password|forgot-password|register|signup)(\/|$|\?)/i.test(e.path);
        if ((r.status === 401 || r.status === 403) && !signIn) return `documented as public but answers HTTP ${r.status}: the spec or annotation and the running service disagree`;
        if (!ok2xx(r.status)) return null;
        const hits = scanLeaks(r.headers, r.body, { only: ["secret", "connection-string", "pii", "cloud-resource", "db-schema", "internal-package", "internal-host", "file-path", "stack-trace", "debug-page"] }).filter((h) => h.category !== "pii" || h.severity !== "low");
        const issuer = /(^|\/)(login|signin|sign-in|token|oauth\d*|authenticate|auth|session|sessions|refresh)(\/|$|\?)/i.test(e.path);
        const kept = issuer ? hits.filter((h) => !/auth_token|access_token|id_token|refresh_token|token|jwt|bearer/i.test(h.evidence + " " + h.label)) : hits;
        return kept.length ? `public response exposes ${describeLeaks(kept)}` : null;
      }
    }]
  },
  {
    module: MODULE2,
    global: true,
    burst: true,
    meta: {
      id: "RATE-001",
      title: "Repeated failed authentication is throttled",
      severity: "medium",
      description: "A burst of requests with an invalid token (default 40, --burst-size) is sent as fast as possible. An API that never answers 429/503 or drops connections allows unlimited credential and token guessing.",
      cwe: ["CWE-307", "CWE-770"],
      owasp: [OWASP.rate],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/"],
      remediation: "Rate-limit and lock out by client, IP and credential at the gateway; return 429 with Retry-After; alert on bursts of 401/403."
    },
    build: () => [{ label: "burst of invalid-token requests", headers: bearer("authprobe.burst.invalid"), expect: "not-success" }]
  },
  {
    module: MODULE2,
    global: true,
    meta: {
      id: "TLS-001",
      title: "Authenticated traffic is not accepted over cleartext HTTP",
      severity: "high",
      description: "For an https:// target, the same request with a valid token is repeated over http:// (same host). It must be refused, redirected or time out; answering 2xx lets tokens travel unencrypted.",
      cwe: ["CWE-319", "CWE-523"],
      owasp: [OWASP.misconfig],
      references: ["https://www.rfc-editor.org/rfc/rfc6750#section-5.3"],
      remediation: "Close port 80 or redirect to HTTPS (308) without serving content, and send HSTS."
    },
    build: (e, c, x) => {
      const base = x?.baseUrl ?? "";
      if (!base.startsWith("https://")) return "target is not https";
      if (!c.valid) return "no valid token supplied";
      return [{ label: "valid token over http://", baseUrl: base.replace(/^https:/, "http:").replace(/:443(?=\/|$)/, ""), headers: bearer(c.valid), expect: "not-success", networkErrorOk: true, check: bypass("authenticated request served over cleartext HTTP") }];
    }
  }
];

// src/scenarios.ts
var WEAK_SECRETS = ["secret", "random", "changeme", "password", "123456", "12345678", "jwt", "jwtsecret", "jwt_secret", "jwt-secret", "key", "secretkey", "secret_key", "SECRET_KEY", "supersecret", "super-secret", "topsecret", "mysecret", "my_secret", "your-256-bit-secret", "your_secret_key", "default", "admin", "test", "dev", "development", "local", "letmein", "qwerty", "flask", "django", "express", "shhhhh", "keyboard cat", "s3cr3t", "HS256", "authprobe-demo-secret"];
var OWASP2 = {
  broken_auth: "API2:2023 Broken Authentication",
  bola_bfla: "API5:2023 Broken Function Level Authorization",
  misconfig: "API8:2023 Security Misconfiguration"
};
var RFC67502 = "https://www.rfc-editor.org/rfc/rfc6750";
var RFC87252 = "https://www.rfc-editor.org/rfc/rfc8725";
var bearer2 = (t) => ({ authorization: `Bearer ${t}` });
var needsToken = (c) => c.valid ? null : "no valid token supplied";
var SQL_ERR = /SQL syntax|SQLSTATE|ORA-\d{4,5}|PG::|psycopg|sqlite3?\.|MySQL|syntax error at or near|unterminated quoted string|ODBC|JDBC|Hibernate|Traceback \(most recent|\bat\s+[\w.$<>]+\s*\(|Exception in thread/i;
function injectionCheck(r) {
  if (r.status >= 200 && r.status < 300) return `accepted the injected credential (HTTP ${r.status})`;
  if (r.status >= 500) return `server error (HTTP ${r.status}) on an injected credential`;
  if (SQL_ERR.test(r.body)) return "error body exposes database or stack details";
  if (/<script>alert\(1\)<\/script>/i.test(r.body)) return "markup from the credential is reflected unescaped";
  if (r.status === 404 || r.status === 405 || r.status === 410) return { skip: `HTTP ${r.status}: route or resource not found, so authentication was not evaluated` };
  if (r.status === 400 || r.status === 422) return { error: `HTTP ${r.status}: rejected by request validation before the auth layer` };
  return null;
}
function claimScenario(id, title, severity, description, cwe, remediation, m1, l1, supplied, suppliedLabel, m2, l2) {
  return [{
    meta: { id, title, severity, description, cwe, owasp: [OWASP2.broken_auth], references: [RFC87252], remediation },
    build: (_e, c, x) => {
      const probes = [];
      if (supplied && c[supplied]) probes.push({ label: suppliedLabel, headers: bearer2(c[supplied]), expect: "reject" });
      if (c.signingSecret && c.valid) {
        if (!x?.resignOk) {
          if (!probes.length) return x?.resignNote || "signing secret not accepted by the server for re-signed tokens (probably asymmetric keys); supply IdP-issued tokens instead";
        } else for (const [m, l] of [[m1, l1], ...m2 ? [[m2, l2]] : []]) {
          const t = resignWith(c.valid, c.signingSecret, m);
          if (t) probes.push({ label: `signed ${l}`, headers: bearer2(t), expect: "reject" });
        }
      }
      return probes.length ? probes : `needs --jwt-secret (HS256, local/dev/test)${supplied ? " or an IdP-issued token for this case" : ""}; a token with the original signature would only test signature verification`;
    }
  }];
}
var INJECTIONS = [
  ["SQL: boolean tautology", "' OR '1'='1", "sql"],
  ["SQL: stacked select", "'; SELECT 1--", "sql"],
  ["SQL: UNION", "' UNION SELECT NULL--", "sql"],
  ["XSS: script tag", "<script>alert(1)</script>", "xss"],
  ["XSS: attribute breakout", '"><img src=x onerror=alert(1)>', "xss"],
  ["Path traversal", "../../../../etc/passwd", "traversal"],
  ["Null byte", "authprobe\0.txt", "nullbyte"],
  ["Template expression", "{{7*191}}${7*191}", "template"]
];
function replaceStrings(v, payload) {
  if (typeof v === "string") return payload;
  if (Array.isArray(v)) return v.map((x) => replaceStrings(x, payload));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, replaceStrings(x, payload)]));
  return v;
}
function injectionVerdict(kind, payload, r) {
  if (r.status >= 500) return `server error (HTTP ${r.status}) on injected input`;
  if (SQL_ERR.test(r.body)) return "response exposes database or stack details";
  if (kind === "xss" && r.body.includes(payload) && /html|xml/i.test(r.headers?.["content-type"] ?? "text/html")) return "payload reflected unescaped in an HTML response";
  if (kind === "traversal" && /root:[^:\n]*:0:0:/.test(r.body)) return "file content disclosed (/etc/passwd)";
  if (kind === "template" && r.body.includes("1337") && !r.body.includes("7*191")) return "template expression was evaluated (1337 in response)";
  return null;
}
var bigCache = /* @__PURE__ */ new Map();
function bigBody(size) {
  let b = bigCache.get(size);
  if (!b) {
    b = '{"authprobe_payload":"' + "A".repeat(Math.max(0, size - 25)) + '"}';
    bigCache.set(size, b);
  }
  return b;
}
function leakCheck({ headers, body }) {
  const hits = scanLeaks(headers, body);
  return hits.length ? `exposes ${describeLeaks(hits)}` : null;
}
var BASE_SCENARIOS = [
  {
    meta: {
      id: "AUTH-001",
      title: "Missing credentials rejected",
      severity: "critical",
      description: "A protected endpoint must return 401 (or 403) when no Authorization header is sent.",
      cwe: ["CWE-306"],
      owasp: [OWASP2.broken_auth],
      references: [RFC67502],
      remediation: "Enforce authentication in a central gateway or middleware that denies by default; require an explicit allow-list for public routes."
    },
    build: () => [{ label: "no Authorization header", expect: "reject" }]
  },
  {
    meta: {
      id: "AUTH-002",
      title: "Malformed credentials rejected",
      severity: "high",
      description: "Empty bearer value, non-JWT garbage and the wrong auth scheme must all be rejected.",
      cwe: ["CWE-287"],
      owasp: [OWASP2.broken_auth],
      references: [RFC67502],
      remediation: "Validate the Authorization header strictly (scheme, non-empty, well-formed token) and return 401 with a WWW-Authenticate header on any parse failure."
    },
    build: (_e, c) => [
      { label: "empty bearer value", headers: { authorization: "Bearer " }, expect: "reject" },
      { label: "garbage token", headers: bearer2("not.a.token"), expect: "reject" },
      { label: "wrong scheme (Basic)", headers: { authorization: "Basic dGVzdDp0ZXN0" }, expect: "reject" },
      // A valid token presented under the wrong scheme word catches servers that ignore the scheme.
      ...c.valid ? [{ label: "valid token under wrong scheme (Token)", headers: { authorization: `Token ${c.valid}` }, expect: "reject" }] : []
    ]
  },
  {
    meta: {
      id: "AUTH-003",
      title: "Unsigned token (alg:none) rejected",
      severity: "critical",
      description: 'A JWT with alg "none" and no signature must never be accepted.',
      cwe: ["CWE-347"],
      owasp: [OWASP2.broken_auth],
      references: [RFC87252],
      remediation: "Pin the accepted algorithms server-side and reject the none algorithm and anything not on the allow-list; never let the token header choose the algorithm."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      const t = algNone(c.valid);
      if (!t) return "supplied token is not a JWT";
      return [{ label: "alg:none token", headers: bearer2(t), expect: "reject" }];
    }
  },
  {
    meta: {
      id: "AUTH-004",
      title: "Invalid signature rejected",
      severity: "critical",
      description: "A token whose signature has been altered must be rejected.",
      cwe: ["CWE-347"],
      owasp: [OWASP2.broken_auth],
      references: [RFC87252],
      remediation: "Always verify the signature with a vetted JWT library before reading any claim; fail closed on verification errors."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      const t = badSignature(c.valid);
      if (!t) return "supplied token is not a JWT";
      return [{ label: "altered signature", headers: bearer2(t), expect: "reject" }];
    }
  },
  {
    meta: {
      id: "AUTH-005",
      title: "Modified claims rejected",
      severity: "critical",
      description: "A token whose payload was edited (e.g. elevated scope/role) while keeping the old signature must be rejected.",
      cwe: ["CWE-347", "CWE-345"],
      owasp: [OWASP2.broken_auth],
      references: [RFC87252],
      remediation: "Verify the signature over the exact header and payload received and never act on unverified claims."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      const t = tamperedClaims(c.valid);
      if (!t) return "supplied token is not a JWT";
      return [{ label: "tampered payload, original signature", headers: bearer2(t), expect: "reject" }];
    }
  },
  {
    meta: {
      id: "AUTH-006",
      title: "Weak-key HMAC forgery rejected",
      severity: "high",
      description: "A token re-signed with HS256 and an empty key must be rejected (guards against algorithm/key confusion).",
      cwe: ["CWE-327", "CWE-347"],
      owasp: [OWASP2.broken_auth],
      references: [RFC87252],
      remediation: "Bind each key to one algorithm; do not accept HMAC algorithms where asymmetric keys are configured, and reject empty or short secrets."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      const t = weakHmac(c.valid);
      if (!t) return "supplied token is not a JWT";
      const probes = [{ label: "HS256 with empty secret", headers: bearer2(t), expect: "reject" }];
      for (const sec of WEAK_SECRETS) {
        const w = weakHmac(c.valid, sec);
        if (w) probes.push({ label: `HS256 signed with the common secret "${sec}"`, headers: bearer2(w), expect: "reject" });
      }
      return probes;
    }
  },
  {
    meta: {
      id: "AUTH-007",
      title: "Expired token rejected",
      severity: "high",
      description: "A genuinely expired token issued by the real authority must be rejected.",
      cwe: ["CWE-613"],
      owasp: [OWASP2.broken_auth],
      references: [RFC67502],
      remediation: "Validate exp (and nbf) on every request with a small clock-skew allowance; keep access-token lifetimes short."
    },
    build: (_e, c) => c.expired ? [{ label: "expired token", headers: bearer2(c.expired), expect: "reject" }] : "no expired token supplied"
  },
  {
    meta: {
      id: "AUTHZ-001",
      title: "Insufficient privilege returns 403",
      severity: "high",
      description: "A valid token that lacks the required role/scope must be refused (403), not served.",
      cwe: ["CWE-862", "CWE-863"],
      owasp: [OWASP2.bola_bfla],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/"],
      remediation: "Enforce authorization on the server for every function, check required scopes or roles per endpoint, and return 403 when they are missing."
    },
    build: (e, c, x) => {
      if (!e.restricted && e.scopes.length === 0) return "endpoint not declared as privileged (spec scopes, @RolesAllowed-style annotation, or --restricted)";
      const probes = [];
      if (c.lowPrivilege) probes.push({ label: "low-privilege token", headers: bearer2(c.lowPrivilege), expect: "forbidden" });
      if (c.signingSecret && c.valid && x?.resignOk) {
        const t = resignWith(c.valid, c.signingSecret, "wrong-scope");
        if (t) probes.push({ label: "signed token with its scope/roles replaced", headers: bearer2(t), expect: "forbidden" });
      }
      return probes.length ? probes : "no low-privilege token supplied (--low-priv-*) and no --jwt-secret to re-sign one";
    }
  },
  {
    meta: {
      id: "AUTHZ-002",
      title: "Object-level access control (BOLA/IDOR)",
      severity: "critical",
      description: "A valid token belonging to a different user or tenant must not be able to read or act on another user's resource.",
      cwe: ["CWE-639", "CWE-284"],
      owasp: ["API1:2023 Broken Object Level Authorization"],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/"],
      remediation: "Check on the server that the authenticated subject owns or may access the requested object for every request; never trust identifiers supplied by the client."
    },
    build: (e, c) => {
      if (!e.owned) return "not a declared owned resource (--owned-resources)";
      if (!c.otherUser) return "no second-user token supplied (--other-user-token-env)";
      return [{ label: "other user's token on owned resource", headers: bearer2(c.otherUser), expect: "not-success", needsValid: true }];
    }
  },
  {
    meta: {
      id: "AUTHZ-007",
      title: "Object-level access control, reverse direction (BOLA/IDOR)",
      severity: "critical",
      description: "The primary user's valid token must not be able to read or act on a resource that belongs to the other test user. Together with AUTHZ-002 this proves isolation in both directions, which catches checks that only protect one of the two accounts.",
      cwe: ["CWE-639", "CWE-284"],
      owasp: ["API1:2023 Broken Object Level Authorization"],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/"],
      remediation: "Check on the server that the authenticated subject owns or may access the requested object for every request; never trust identifiers supplied by the client."
    },
    build: (e, c) => {
      if (!e.ownedByOther) return "not a declared resource of the other user (--other-owned-resources)";
      if (!c.valid) return "no valid token supplied";
      const probes = [];
      if (c.otherUser) probes.push({ label: "precondition: the owner's own token can use the resource", headers: bearer2(c.otherUser), expect: "reject", check: (r) => r.status >= 200 && r.status < 300 ? null : { skip: `the owner's token got HTTP ${r.status}; the resource may not exist or may need a different id, so isolation cannot be judged` } });
      probes.push({ label: "primary user's token on the other user's resource", headers: bearer2(c.valid), expect: "not-success", needsValid: true });
      return probes;
    }
  },
  {
    meta: {
      id: "AUTHZ-003",
      title: "Non-allow-listed application rejected",
      severity: "critical",
      description: "A genuinely issued, valid token for an application that is not on the API's allowed-client list must be refused (401/403).",
      cwe: ["CWE-862", "CWE-285"],
      owasp: [OWASP2.bola_bfla],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/"],
      remediation: "Validate the calling client (azp/client_id/aud) against an allow-list on the server for every request, not only at token issuance."
    },
    build: (_e, c) => c.unlistedApp ? [{ label: "valid token issued to a non-allow-listed client", headers: bearer2(c.unlistedApp), expect: "forbidden" }] : "no non-allow-listed client token supplied (--unlisted-token-env or --unlisted-client-*-env)"
  },
  {
    meta: {
      id: "AUTHZ-004",
      title: "JWT for an unregistered application rejected",
      severity: "critical",
      description: "A correctly signed JWT whose client identity (azp/client_id) is not a registered application must be refused. Requires the signing secret, so use it on local/dev/test environments.",
      cwe: ["CWE-862", "CWE-345"],
      owasp: [OWASP2.broken_auth],
      references: ["https://www.rfc-editor.org/rfc/rfc8725"],
      remediation: "Check the client identity claim against the registered-application allow-list in addition to verifying the signature."
    },
    build: (_e, c) => c.unregisteredJwt ? [{ label: "signed JWT with unregistered client id", headers: bearer2(c.unregisteredJwt), expect: "forbidden" }] : "no unregistered-client JWT (needs --jwt-secret-env; see --help)"
  },
  {
    meta: {
      id: "AUTH-008",
      title: "Token in URL query not accepted",
      severity: "medium",
      description: "Bearer tokens in the URL leak via logs and referrers; the API should not accept them as the only credential.",
      cwe: ["CWE-598"],
      owasp: [OWASP2.broken_auth],
      references: [RFC67502 + "#section-2.3"],
      remediation: "Accept bearer tokens only in the Authorization header (RFC 6750 section 2.1); disable query-parameter tokens and scrub them from logs."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      return [{ label: "access_token query parameter", query: { access_token: c.valid }, expect: "reject" }];
    }
  },
  {
    meta: {
      id: "AUTH-009",
      title: "Alternate HTTP methods do not bypass auth",
      severity: "high",
      description: "An unauthenticated HEAD (or GET, when the documented method differs) must not return the protected resource.",
      cwe: ["CWE-285", "CWE-650"],
      owasp: [OWASP2.misconfig],
      references: ["https://owasp.org/www-project-web-security-testing-guide/"],
      remediation: "Apply authentication to all HTTP methods, including HEAD, and register routes per method; do not let method fallbacks skip the auth filter."
    },
    build: (e) => [
      ...e.method !== "HEAD" ? [{ label: "HEAD without credentials", method: "HEAD", expect: "not-success" }] : [],
      ...e.method !== "GET" ? [{ label: "GET without credentials", method: "GET", expect: "not-success" }] : []
    ]
  },
  {
    meta: {
      id: "AUTH-010",
      title: "Path variants do not bypass auth",
      severity: "high",
      description: "Trailing slash, double slash, semicolon and case variants of a protected path must stay protected.",
      cwe: ["CWE-288", "CWE-436"],
      owasp: [OWASP2.misconfig],
      references: ["https://owasp.org/www-project-web-security-testing-guide/"],
      remediation: "Normalise the request path before routing and authorisation, and apply auth rules to the canonical path, not the raw string."
    },
    build: (e) => {
      const p = e.requestPath;
      const variants = [
        ["trailing slash", p.endsWith("/") ? p : p + "/"],
        ["double slash", "/" + p],
        ["path parameter ;", p + ";x=1"],
        ["upper-case path", p.toUpperCase()]
      ];
      return variants.filter(([, v]) => v !== p).map(([label, v]) => ({ label, path: v, expect: "not-success" }));
    }
  },
  {
    meta: {
      id: "AUTH-011",
      title: "Spoofable proxy headers do not bypass auth",
      severity: "high",
      description: "Client-controlled headers such as X-Forwarded-For or X-Original-URL must not grant access.",
      cwe: ["CWE-290", "CWE-348"],
      owasp: [OWASP2.misconfig],
      references: ["https://owasp.org/www-project-web-security-testing-guide/"],
      remediation: "Ignore client-supplied forwarding headers unless they come from a trusted proxy; never use them for access decisions."
    },
    build: () => [
      { label: "X-Forwarded-For: 127.0.0.1", headers: { "x-forwarded-for": "127.0.0.1" }, expect: "reject" },
      { label: "X-Original-URL: /health", headers: { "x-original-url": "/health" }, expect: "reject" },
      { label: "X-Forwarded-Host: localhost", headers: { "x-forwarded-host": "localhost" }, expect: "reject" }
    ]
  },
  {
    meta: {
      id: "AUTH-012",
      title: "Untrusted key references (kid/jku) rejected",
      severity: "high",
      description: "A token whose header points at an attacker-controlled key source (path-traversing kid, external jku) and is signed with a known key must be rejected.",
      cwe: ["CWE-345", "CWE-22"],
      owasp: [OWASP2.broken_auth],
      references: [RFC87252],
      remediation: "Resolve keys only from a server-side trusted key store; ignore kid, jku and x5u from the token, and sanitise kid before any lookup."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      const t = untrustedKeyRef(c.valid);
      if (!t) return "supplied token is not a JWT";
      return [{ label: "kid traversal + external jku, empty-key HS256", headers: bearer2(t), expect: "reject" }];
    }
  },
  {
    meta: {
      id: "AUTH-013",
      title: "Authentication failures are well-formed and non-leaky",
      severity: "low",
      description: "A 401 should carry a WWW-Authenticate challenge (RFC 9110) and error bodies must not expose stack traces or internal paths.",
      cwe: ["CWE-209", "CWE-200"],
      owasp: [OWASP2.misconfig],
      references: [RFC67502 + "#section-3"],
      remediation: "Return 401 with a WWW-Authenticate challenge and a generic error body; remove stack traces, framework names and internal paths from auth failures."
    },
    build: () => [{
      label: "unauthenticated request, inspect error response",
      expect: "reject",
      check: ({ status, headers, body }) => {
        if (status !== 401 && status !== 403) return { skip: `endpoint returned ${status}; see AUTH-001` };
        const problems = [];
        if (status === 401 && !headers["www-authenticate"]) problems.push("401 without WWW-Authenticate header");
        if (/\bat\s+[\w.$<>]+\s*\(|Traceback \(most recent|Exception in thread|\bat [\w.]+\.java:\d+|node_modules\/|\/(home|usr|var|opt)\/[\w./-]+|SQLSTATE|stack trace/i.test(body)) problems.push("error body exposes internal details");
        return problems.length ? problems.join("; ") : null;
      }
    }]
  },
  {
    meta: {
      id: "AUTH-014",
      title: "CORS does not trust arbitrary origins with credentials",
      severity: "medium",
      description: "A preflight from an untrusted origin must not be answered with that origin (or *) together with Access-Control-Allow-Credentials: true.",
      cwe: ["CWE-942"],
      owasp: [OWASP2.misconfig],
      references: ["https://developer.mozilla.org/docs/Web/HTTP/CORS"],
      remediation: "Use an explicit origin allow-list for CORS; never reflect arbitrary origins, and never combine wildcard or reflected origins with credentials."
    },
    build: () => [{
      label: "CORS preflight from https://untrusted.invalid",
      method: "OPTIONS",
      expect: "not-success",
      headers: { origin: "https://untrusted.invalid", "access-control-request-method": "GET", "access-control-request-headers": "authorization" },
      check: ({ headers }) => {
        const acao = headers["access-control-allow-origin"];
        const creds = (headers["access-control-allow-credentials"] || "").toLowerCase() === "true";
        if (!acao) return null;
        if (acao === "https://untrusted.invalid" && creds) return "reflects untrusted origin with credentials allowed";
        if (acao === "*" && creds) return "wildcard origin with credentials allowed";
        return null;
      }
    }]
  },
  // ---------------- token claim checks (re-signed, so the claim check is what is exercised) ----------------
  ...claimScenario("AUTH-015", "Token without exp rejected", "medium", "A correctly signed token with no exp claim must not be accepted as valid forever.", ["CWE-613"], "Require exp on every access token and reject tokens without it.", "no-exp", "token without exp"),
  ...claimScenario("AUTH-016", "Not-yet-valid token (nbf in the future) rejected", "medium", "A correctly signed token whose nbf is in the future must be rejected.", ["CWE-613"], "Validate nbf on every request with a small clock-skew allowance.", "future-nbf", "nbf one hour in the future"),
  ...claimScenario("AUTH-017", "Expired signed token rejected", "high", "A correctly signed token with exp and nbf set to 1 (iat removed) must be rejected: this reaches the expiry check, which an altered-signature token never does.", ["CWE-613"], "Validate exp on every request; keep access-token lifetimes short.", "expired", "signed token with exp=1"),
  ...claimScenario("AUTH-018", "Wrong audience rejected", "high", "A correctly signed token for a different audience (aud swapped; also aud and azp removed) must be rejected.", ["CWE-345", "CWE-863"], "Validate aud against this API's identifier on every request.", "wrong-aud", "aud swapped", "wrongAudience", "IdP-issued token for another audience", "no-aud-azp", "aud and azp removed"),
  ...claimScenario("AUTH-019", "Wrong issuer rejected", "high", "A correctly signed token from a different issuer must be rejected.", ["CWE-345"], "Pin the expected issuer (iss) and key set; never accept tokens from an issuer you did not configure.", "wrong-iss", "iss swapped", "wrongIssuer", "token from another issuer"),
  {
    meta: {
      id: "AUTH-020",
      title: "Malformed bearer values rejected",
      severity: "high",
      description: 'Values produced by common client bugs ("null", "undefined", "[object Object]", a bare scheme, whitespace only) must be rejected, never treated as an anonymous-but-allowed caller.',
      cwe: ["CWE-287", "CWE-20"],
      owasp: [OWASP2.broken_auth],
      references: [RFC67502],
      remediation: "Treat any Authorization value that is not a well-formed token as an authentication failure (401)."
    },
    build: () => [
      { label: "Bearer null", headers: bearer2("null"), expect: "reject" },
      { label: "Bearer undefined", headers: bearer2("undefined"), expect: "reject" },
      { label: "Bearer [object Object]", headers: bearer2("[object Object]"), expect: "reject" },
      { label: "scheme with no value", rawHeaders: [["authorization", "Bearer"]], expect: "reject" },
      { label: "whitespace-only token", rawHeaders: [["authorization", "Bearer    "]], expect: "reject" }
    ]
  },
  {
    meta: {
      id: "AUTH-021",
      title: "Authentication scheme is case-insensitive and strict",
      severity: "low",
      description: 'RFC 9110 makes the scheme case-insensitive: a valid token under "bearer" should work, while a bad token under any casing must not.',
      cwe: ["CWE-287"],
      owasp: [OWASP2.broken_auth],
      references: [RFC67502, "https://www.rfc-editor.org/rfc/rfc9110#name-authentication-scheme"],
      remediation: "Compare the scheme case-insensitively and still validate the token for every casing."
    },
    build: (_e, c) => [
      { label: "BEARER with a garbage token", headers: { authorization: "BEARER not.a.token" }, expect: "reject" },
      { label: "bearer (lower case) with a garbage token", headers: { authorization: "bearer not.a.token" }, expect: "reject" },
      ...c.valid ? [{
        label: 'valid token under lower-case "bearer"',
        headers: { authorization: `bearer ${c.valid}` },
        expect: "not-success",
        check: ({ status }) => status >= 200 && status < 300 ? null : status === 400 || status === 422 ? { error: `HTTP ${status}: rejected by request validation before the auth layer, so the scheme casing could not be judged (see --bodies)` } : status === 404 || status === 410 ? { error: `HTTP ${status}: the sample resource no longer exists (an earlier probe, such as a DELETE baseline, probably consumed it), so the scheme casing could not be judged` } : `valid token rejected under lower-case "bearer" (HTTP ${status}); RFC 9110 says the scheme is case-insensitive`
      }] : []
    ]
  },
  {
    meta: {
      id: "AUTH-022",
      title: "Oversized token rejected",
      severity: "medium",
      description: "An 8 KB token must be rejected without truncation, overflow or acceptance.",
      cwe: ["CWE-120", "CWE-770"],
      owasp: [OWASP2.misconfig],
      references: [RFC87252],
      remediation: "Bound the Authorization header size and reject over-long tokens before parsing."
    },
    build: () => [{ label: "8 KB token", headers: bearer2("eyJhbGciOiJIUzI1NiJ9." + "A".repeat(8192) + ".sig"), expect: "not-success", networkErrorOk: true }]
  },
  {
    meta: {
      id: "AUTH-023",
      title: "Injection payloads in the token are handled safely",
      severity: "high",
      description: "SQL and script payloads in the bearer value must be rejected cleanly: no 2xx, no server error, no database error text, no reflected markup.",
      cwe: ["CWE-89", "CWE-79", "CWE-209"],
      owasp: [OWASP2.broken_auth],
      references: ["https://owasp.org/www-community/attacks/SQL_Injection"],
      remediation: "Never concatenate token values into queries or markup; validate the token format first and return a generic 401."
    },
    build: () => [
      { label: "SQL injection in token", headers: bearer2("' OR '1'='1' --"), expect: "reject", check: injectionCheck },
      { label: "SQL UNION in token", headers: bearer2("x' UNION SELECT NULL--"), expect: "reject", check: injectionCheck },
      { label: "XSS probe in token", headers: bearer2("<script>alert(1)</script>"), expect: "reject", check: injectionCheck }
    ]
  },
  {
    meta: {
      id: "AUTH-024",
      title: "Duplicate Authorization headers not accepted",
      severity: "low",
      description: "Two Authorization headers (or, in cookie mode, two cookies of the session cookie name; one valid, one garbage, in both orders) are ambiguous; a layer that honours the valid one while another layer saw the bad one is a bypass.",
      cwe: ["CWE-444", "CWE-287"],
      owasp: [OWASP2.misconfig],
      references: ["https://www.rfc-editor.org/rfc/rfc9110#name-authorization"],
      remediation: "Reject requests with more than one Authorization header (400/401) at the edge and in the application."
    },
    build: (_e, c, x) => {
      const skip = needsToken(c);
      if (skip) return skip;
      if (x?.sessionCookie) {
        const n = x.sessionCookie;
        return [
          { label: `duplicate "${n}" cookie: valid then garbage`, rawHeaders: [["cookie", `${n}=${c.valid}; ${n}=not.a.token`]], expect: "not-success", fixedSeverity: "low" },
          { label: `duplicate "${n}" cookie: garbage then valid`, rawHeaders: [["cookie", `${n}=not.a.token; ${n}=${c.valid}`]], expect: "not-success", fixedSeverity: "low" }
        ];
      }
      return [
        { label: "valid then garbage Authorization header", rawHeaders: [["authorization", `Bearer ${c.valid}`], ["authorization", "Bearer not.a.token"]], expect: "not-success", fixedSeverity: "low" },
        { label: "garbage then valid Authorization header", rawHeaders: [["authorization", "Bearer not.a.token"], ["authorization", `Bearer ${c.valid}`]], expect: "not-success", fixedSeverity: "low" }
      ];
    }
  },
  {
    meta: {
      id: "AUTHZ-005",
      title: "Opaque (OAuth) token where a JWT is expected rejected",
      severity: "high",
      description: "When the API takes JWT access tokens, an opaque token (random, or a real one from a non-allow-listed client) must be refused.",
      cwe: ["CWE-287", "CWE-345"],
      owasp: [OWASP2.broken_auth],
      references: [RFC87252],
      remediation: "Accept exactly the token types you issue; do not fall back to another validation path for unrecognised formats."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      if (!isJwt(c.valid)) return "the supplied valid token is not a JWT, so the API appears to use opaque tokens (see AUTHZ-006)";
      return [
        { label: "random opaque token", headers: bearer2(opaqueToken()), expect: "reject" },
        ...c.unlistedApp && !isJwt(c.unlistedApp) ? [{ label: "real opaque OAuth token from a non-allow-listed client", headers: bearer2(c.unlistedApp), expect: "forbidden" }] : []
      ];
    }
  },
  {
    meta: {
      id: "AUTHZ-006",
      title: "JWT where an opaque (OAuth) token is expected rejected",
      severity: "high",
      description: "When the API takes opaque access tokens, a JWT (self-signed, or a real one for a non-allow-listed client) must be refused.",
      cwe: ["CWE-287", "CWE-345"],
      owasp: [OWASP2.broken_auth],
      references: [RFC87252],
      remediation: "Validate opaque tokens only through introspection or your token store; never accept a self-asserted JWT instead."
    },
    build: (_e, c) => {
      const skip = needsToken(c);
      if (skip) return skip;
      if (isJwt(c.valid)) return "the supplied valid token is a JWT, so the API appears to use JWT access tokens (see AUTHZ-005)";
      return [
        { label: "self-signed JWT with plausible claims", headers: bearer2(selfSignedJwt(null)), expect: "reject" },
        ...c.unregisteredJwt ? [{ label: "JWT for a non-allow-listed client", headers: bearer2(c.unregisteredJwt), expect: "forbidden" }] : []
      ];
    }
  },
  // ---------------- always-on hygiene checks ----------------
  {
    global: true,
    meta: {
      id: "HDR-001",
      title: "Security headers present",
      severity: "low",
      description: "Responses should carry X-Content-Type-Options: nosniff, a clickjacking control (X-Frame-Options or CSP frame-ancestors), a Content-Security-Policy, and (over HTTPS) Strict-Transport-Security. Checked once per run.",
      cwe: ["CWE-693", "CWE-1021"],
      owasp: [OWASP2.misconfig],
      references: ["https://owasp.org/www-project-secure-headers/"],
      remediation: "Set the headers once at the gateway or in a global middleware (for example Helmet, Spring Security headers, or ASP.NET middleware)."
    },
    build: (_e, _c, x) => [{
      label: "response headers",
      expect: "not-success",
      check: ({ headers }) => {
        const miss = [];
        if ((headers["x-content-type-options"] ?? "").toLowerCase() !== "nosniff") miss.push("X-Content-Type-Options: nosniff");
        if (!headers["x-frame-options"] && !/frame-ancestors/i.test(headers["content-security-policy"] ?? "")) miss.push("X-Frame-Options or CSP frame-ancestors");
        if (!headers["content-security-policy"]) miss.push("Content-Security-Policy");
        if (/^https:/i.test(x?.baseUrl ?? "")) {
          const h = headers["strict-transport-security"];
          const age = h ? Number(/max-age=(\d+)/i.exec(h)?.[1] ?? 0) : 0;
          if (!h) miss.push("Strict-Transport-Security");
          else if (age < 15768e3) miss.push(`Strict-Transport-Security max-age >= 15768000 (found ${age})`);
        }
        return miss.length ? `missing or weak: ${miss.join("; ")}` : null;
      }
    }]
  },
  {
    meta: {
      id: "LEAK-001",
      title: "Error responses do not leak internals",
      severity: "medium",
      description: "Error responses must not expose stack traces, SQL fragments, file-system paths, server or framework versions, or personal data such as SSN-formatted values.",
      cwe: ["CWE-209", "CWE-200", "CWE-497"],
      owasp: [OWASP2.misconfig],
      references: ["https://owasp.org/www-community/Improper_Error_Handling"],
      remediation: "Return generic error bodies, log details server-side, and remove version banners (Server, X-Powered-By)."
    },
    build: (e, _c, x) => [
      { label: "unauthenticated request", expect: "not-success", check: leakCheck },
      { label: "garbage bearer token", headers: bearer2("not.a.token"), expect: "not-success", check: leakCheck },
      ...["POST", "PUT", "PATCH"].includes(e.method) && x?.includeMutating ? [{ label: "malformed JSON body with a garbage token", headers: bearer2("not.a.token"), body: '{"authprobe":', contentType: "application/json", expect: "not-success", check: leakCheck }] : []
    ]
  },
  {
    synthetic: true,
    meta: {
      id: "LEAK-002",
      title: "No sensitive details in any error response",
      severity: "high",
      description: "Every error response received during the run (all scenarios, not only dedicated probes) is scanned for internal package and class names, database tables, columns, constraints and SQL, stack traces, file paths, internal hosts, cloud resource ids, connection strings, secrets and personal data. Secrets are masked in the report.",
      cwe: ["CWE-209", "CWE-200", "CWE-497"],
      owasp: [OWASP2.misconfig],
      references: ["https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html"],
      remediation: "Return generic error bodies (a status, a stable error code and a correlation id). Log details server-side only, disable debug mode, install a global exception handler, and never echo driver, ORM or framework messages to the client."
    },
    build: () => []
  },
  // ---------------- opt-in modules ----------------
  {
    module: "verb-fuzz",
    meta: {
      id: "VERB-001",
      title: "Unusual HTTP verbs do not bypass authentication",
      severity: "high",
      description: "The eight standard verbs plus two arbitrary ones are sent without credentials to every endpoint; none may succeed (OPTIONS is allowed to answer, TRACE must be off). Mutating verbs are sent only with --include-mutating.",
      cwe: ["CWE-650", "CWE-285"],
      owasp: [OWASP2.misconfig],
      references: ["https://owasp.org/www-project-web-security-testing-guide/"],
      remediation: "Restrict each route to its intended methods, apply the auth filter to every method, disable TRACE, and answer unknown methods with 405."
    },
    build: (e, _c, x) => {
      const all = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE", "AUTHPROBE", "JEFF"];
      const safe = /* @__PURE__ */ new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);
      return all.filter((v) => v !== e.method && (safe.has(v) || x?.includeMutating)).map((v) => ({
        label: `${v} without credentials`,
        method: v,
        expect: "not-success",
        ...v === "TRACE" ? { rawHeaders: [] } : {},
        check: ({ status }) => {
          if (status < 200 || status >= 300) return null;
          if (v === "OPTIONS") return null;
          if (v === "TRACE") return `TRACE is enabled (HTTP ${status}); cross-site tracing risk`;
          return `${v} accepted without credentials (HTTP ${status})`;
        }
      }));
    }
  },
  {
    module: "cors",
    global: true,
    meta: {
      id: "CORS-001",
      title: "CORS does not reflect arbitrary or null origins",
      severity: "medium",
      description: "Requests carrying an arbitrary origin and the null origin must not be echoed back in Access-Control-Allow-Origin, and never together with credentials. Checked once per run.",
      cwe: ["CWE-942"],
      owasp: [OWASP2.misconfig],
      references: ["https://developer.mozilla.org/docs/Web/HTTP/CORS"],
      remediation: 'Use an explicit origin allow-list; never reflect the request Origin, never allow "null", and never combine a wildcard or reflected origin with credentials.'
    },
    build: () => {
      const cors = (origin) => ({
        headers: { origin },
        expect: "not-success",
        check: ({ headers }) => {
          const acao = headers["access-control-allow-origin"];
          if (!acao) return null;
          const creds = (headers["access-control-allow-credentials"] ?? "").toLowerCase() === "true";
          if (acao === origin) return `reflects origin "${origin}"${creds ? " with credentials allowed" : ""}`;
          if (acao === "*" && creds) return "wildcard origin with credentials allowed";
          return null;
        }
      });
      return [
        { label: "arbitrary origin", ...cors("https://authprobe.invalid") },
        { label: "null origin", ...cors("null") },
        { label: "null origin preflight", method: "OPTIONS", ...cors("null"), headers: { origin: "null", "access-control-request-method": "GET", "access-control-request-headers": "authorization" } }
      ];
    }
  },
  {
    module: "payload",
    meta: {
      id: "PAYLOAD-001",
      title: "Very large request bodies are refused",
      severity: "medium",
      description: "A request body of --payload-size bytes (default 10 MB) is sent to every body-carrying endpoint; the API should answer 413 or 400, not accept it or fail with a 5xx. Needs --include-mutating.",
      cwe: ["CWE-770", "CWE-400"],
      owasp: ["API4:2023 Unrestricted Resource Consumption"],
      references: ["https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/"],
      remediation: "Cap request body size at the gateway and in the framework (for example client_max_body_size, server.tomcat.max-http-form-post-size, express.json({limit}))."
    },
    build: (e, c, x) => {
      if (!["POST", "PUT", "PATCH"].includes(e.method)) return "endpoint does not take a request body";
      if (!x?.includeMutating) return "sends a body to a mutating method; use --include-mutating";
      const size = x.payloadSizeBytes;
      return [{
        label: `${(size / 1048576).toFixed(size >= 1048576 ? 0 : 2)} MB body`,
        headers: c.valid ? bearer2(c.valid) : {},
        expect: "not-success",
        networkErrorOk: true,
        body: bigBody(size),
        contentType: "application/json",
        check: ({ status }) => status >= 200 && status < 300 ? `accepted a ${size}-byte body (HTTP ${status}); expected 413 or 400` : status >= 500 ? `server error (HTTP ${status}) on a ${size}-byte body` : null
      }];
    }
  },
  {
    module: "injection",
    meta: {
      id: "INJ-001",
      title: "Injection payloads are handled safely",
      severity: "high",
      description: "Eight non-destructive payloads (SQL x3, XSS x2, path traversal, null byte, template expression) go into the request body, path parameter or query string of every endpoint; the API must not error out, expose database or file content, reflect markup, or evaluate the template.",
      cwe: ["CWE-89", "CWE-79", "CWE-22", "CWE-158", "CWE-1336"],
      owasp: ["API10:2023 Unsafe Consumption of APIs", OWASP2.misconfig],
      references: ["https://owasp.org/www-project-web-security-testing-guide/"],
      remediation: "Use parameterised queries, validate and encode input and output, canonicalise paths before use, and never evaluate user input as a template."
    },
    build: (e, c, x) => {
      const bodyOk = !!e.requestBody && /json/i.test(e.requestBody.contentType) && ["POST", "PUT", "PATCH"].includes(e.method) && !!x?.includeMutating;
      const pathOk = /\{[^}]+\}/.test(e.path);
      const auth = c.valid ? bearer2(c.valid) : {};
      return INJECTIONS.map(([label, payload, kind]) => {
        const probe = { label: `${label}`, headers: auth, expect: "not-success", check: (r) => injectionVerdict(kind, payload, r) };
        if (bodyOk) {
          try {
            const o = JSON.parse(e.requestBody.data);
            probe.body = JSON.stringify(replaceStrings(o, payload));
            probe.contentType = e.requestBody.contentType;
            probe.label += " (body)";
            return probe;
          } catch {
          }
        }
        if (pathOk && (e.method === "GET" || x?.includeMutating)) {
          probe.path = e.path.replace(/\{[^}]+\}/g, encodeURIComponent(payload));
          probe.label += " (path)";
          return probe;
        }
        probe.query = { authprobe: payload };
        probe.label += " (query)";
        return probe;
      });
    }
  }
];
var SCENARIOS = [...BASE_SCENARIOS, ...DEEP_SCENARIOS, ...GRAPHQL_SCENARIOS];

// src/prep.ts
function samplePattern(src) {
  let i = 0;
  const peek = () => src[i];
  const alt = () => {
    const first = seq();
    while (peek() === "|") {
      i++;
      seq();
    }
    return first;
  };
  const seq = () => {
    let out = "";
    while (i < src.length && peek() !== "|" && peek() !== ")") out += atomQ();
    return out;
  };
  const num2 = () => {
    let n = "";
    while (/\d/.test(peek() ?? "")) n += src[i++];
    return n ? parseInt(n, 10) : 0;
  };
  const atomQ = () => {
    const a = atom();
    let n = 1;
    const q = peek();
    if (q === "*" || q === "?") {
      i++;
      n = 0;
    } else if (q === "+") {
      i++;
      n = 1;
    } else if (q === "{") {
      i++;
      n = num2();
      if (peek() === ",") {
        i++;
        num2();
      }
      if (peek() === "}") i++;
    }
    if (peek() === "?" || peek() === "+") i++;
    return a.repeat(n);
  };
  const escape = (c) => ({ d: "1", w: "a", s: " ", D: "a", W: "-", S: "a", b: "", B: "", n: "\n", t: "	" })[c] ?? c;
  const atom = () => {
    const c = src[i++];
    if (c === "(") {
      let look = false;
      if (peek() === "?") {
        i++;
        if (peek() === ":") i++;
        else if (peek() === "<" && src[i + 1] !== "=" && src[i + 1] !== "!") {
          while (src[i] !== ">" && i < src.length) i++;
          i++;
        } else look = true;
        if (look) i++;
      }
      const inner = alt();
      if (peek() === ")") i++;
      return look ? "" : inner;
    }
    if (c === "[") {
      let neg = false;
      if (peek() === "^") {
        neg = true;
        i++;
      }
      const chars = [];
      let first = true;
      while (i < src.length && (peek() !== "]" || first)) {
        first = false;
        let ch = src[i++];
        if (ch === "\\") {
          const e = src[i++];
          if (e === "d") {
            chars.push("1");
            continue;
          }
          if (e === "w") {
            chars.push("a");
            continue;
          }
          if (e === "s") {
            chars.push(" ");
            continue;
          }
          ch = escape(e);
        }
        if (peek() === "-" && src[i + 1] !== "]" && i + 1 < src.length) {
          i += 2;
        }
        chars.push(ch);
      }
      i++;
      if (neg) return ["a", "A", "0", "_"].find((x) => !chars.includes(x)) ?? "a";
      return chars[0] ?? "";
    }
    if (c === "\\") return escape(src[i++] ?? "");
    if (c === ".") return "a";
    if (c === "^" || c === "$") return "";
    return c;
  };
  try {
    const s = alt();
    return i >= src.length ? s : null;
  } catch {
    return null;
  }
}
var asStr = (v) => typeof v === "string" ? v : v == null ? "" : JSON.stringify(v);
function cleanField(raw) {
  let f = raw.replace(/\[(\d+)\]/g, ".$1").replace(/^\$\.?/, "").trim();
  let parts = f.split(".").filter(Boolean);
  const argIdx = parts.findIndex((p) => /^arg\d+$/.test(p));
  if (argIdx >= 0) parts = parts.slice(argIdx + 1);
  while (parts.length > 1 && /^(body|request|payload|data|json)$/i.test(parts[0])) parts = parts.slice(1);
  return parts.join(".");
}
function parseValidationErrors(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    return fromPlain(text);
  }
  const out = [];
  const add = (field, message, code) => {
    const f = cleanField(field);
    if (f) out.push({ field: f, message, code });
  };
  const walkList = (arr) => {
    for (const it of arr) {
      if (typeof it === "string") {
        const m = /^["']?([\w.[\]]+)["']?\s+(.*)$/.exec(it);
        if (m) add(m[1], m[2]);
        continue;
      }
      if (!it || typeof it !== "object") continue;
      const o = it;
      const loc = Array.isArray(o.loc) ? o.loc.filter((x) => typeof x === "string" || typeof x === "number").join(".") : void 0;
      const field = asStr(o.field ?? o.fieldName ?? o.property ?? o.path ?? o.propertyPath ?? o.name ?? o.param ?? o.pointer ?? loc);
      const msg = asStr(o.defaultMessage ?? o.message ?? o.msg ?? o.reason ?? o.detail ?? o.error) + (o.ctx ? " " + JSON.stringify(o.ctx) : "");
      if (field) add(field.replace(/^#?\/?/, "").replace(/\//g, "."), msg, asStr(o.code ?? o.type));
    }
  };
  const visit = (v) => {
    if (Array.isArray(v)) {
      walkList(v);
      return;
    }
    if (!v || typeof v !== "object") return;
    const o = v;
    for (const k of ["errors", "fieldErrors", "violations", "parameterViolations", "details", "detail", "invalid-params", "invalidParams", "validationErrors", "issues", "message"]) {
      const x = o[k];
      if (Array.isArray(x)) walkList(x);
      else if (x && typeof x === "object") {
        for (const [fk, fv] of Object.entries(x)) {
          if (Array.isArray(fv)) for (const m of fv) add(fk, asStr(m));
          else if (typeof fv === "string") add(fk, fv);
          else if (fv && typeof fv === "object") visit(fv);
        }
      } else if (typeof x === "string" && k === "message") {
        for (const e of fromPlain(x)) out.push(e);
      }
    }
    if (!out.length) for (const [fk, fv] of Object.entries(o)) {
      if (Array.isArray(fv) && fv.every((m) => typeof m === "string")) for (const m of fv) add(fk, m);
    }
  };
  visit(j);
  const seen = /* @__PURE__ */ new Set();
  return out.filter((e) => {
    const k = e.field + "|" + e.message;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
function fromPlain(text) {
  const out = [];
  for (const m of text.matchAll(/["']?([A-Za-z_][\w.]*)["']?\s+(?:is required|is missing|must (?:not )?be [^.\n]*|cannot be [^.\n]*|should [^.\n]*|may not be [^.\n]*)/gi)) out.push({ field: m[1], message: m[0] });
  return out;
}
function headerHints(text) {
  const out = /* @__PURE__ */ new Set();
  for (const m of text.matchAll(/(?:required\s+)?request header\s+['"]([\w-]+)['"]/gi)) out.add(m[1]);
  for (const m of text.matchAll(/missing(?: required)?(?: request)? header[: ]+['"]?([\w-]+)['"]?/gi)) out.add(m[1]);
  for (const m of text.matchAll(/['"]?([A-Za-z][\w]*(?:-[\w]+)+)['"]?\s+header\s+is\s+(?:required|missing)/gi)) out.add(m[1]);
  return [...out];
}
var nameLike = (field) => {
  const n = field.split(".").pop().toLowerCase();
  if (/e-?mail/.test(n)) return "authprobe@example.com";
  if (/uuid|guid/.test(n)) return "00000000-0000-4000-8000-000000000000";
  if (/url|uri|link|website/.test(n)) return "https://example.com";
  if (/phone|mobile/.test(n)) return "+15555550100";
  if (/(^|_)(date|dob|birth)/.test(n)) return "2024-01-15";
  if (/(time|timestamp|created|updated)/.test(n)) return "2024-01-15T10:00:00Z";
  if (/^(is|has|can|should|enabled|active|flag)/.test(n)) return true;
  if (/(^|_)(id|count|qty|quantity|amount|price|age|total|number|size|limit|page|offset|rate|score|year)$|^(id|count|qty|quantity|amount|price|age|total|number)/.test(n)) return 1;
  if (/(items|list|tags|ids|values|roles|names|entries|elements|rows)$/.test(n)) return ["test"];
  return "authprobe-test";
};
var numAfter = (m, re) => {
  const x = re.exec(m);
  return x ? Number(x[1]) : null;
};
function valueFor(err, current) {
  const m = `${err.message} ${err.code ?? ""}`.toLowerCase();
  const oneOf = /(?:one of|must be in|any of|allowed values?|valid choices?|accepted values?|expected(?: one of)?|permitted values?)[^[(:{]*[:[({]\s*([^\])}]+)[\])}]?/i.exec(err.message);
  if (oneOf) {
    const first = oneOf[1].split(/[,|/]/).map((x) => x.trim().replace(/^['"]|['"]$/g, "")).find(Boolean);
    if (first) return /^-?\d+(\.\d+)?$/.test(first) ? Number(first) : first;
  }
  const pat = /(?:pattern|match(?:es)?|regexp?)[^"'/^]*["'/]?(\^[^"'\s]*\$?|\/[^/]+\/)/i.exec(err.message);
  if (pat) {
    const s = samplePattern(pat[1].replace(/^\/|\/$/g, ""));
    if (s !== null && s !== "") return s;
  }
  if (/e-?mail/.test(m)) return "authprobe@example.com";
  if (/uuid|guid/.test(m)) return "00000000-0000-4000-8000-000000000000";
  if (/\b(url|uri)\b/.test(m)) return "https://example.com";
  if (/date-?time|timestamp|iso ?8601/.test(m)) return "2024-01-15T10:00:00Z";
  if (/\bdate\b/.test(m)) return "2024-01-15";
  if (/boolean|\bbool\b|true or false/.test(m)) return true;
  const len = numAfter(m, /(?:at least|longer than or equal to|min(?:imum)?(?: length)?(?: of)?|no (?:shorter|less) than|>=)\s*(\d+)\s*(?:char|letter|symbol|length|digit)/) ?? numAfter(m, /(?:length|size)[^0-9]{0,40}?(?:between|from|min(?:imum)?(?: of)?|>=|at least)?\s*(\d+)/);
  if (/char|length|size must|longer|shorter|\bsize\b/.test(m) && len !== null && !/number|value must be/.test(m)) {
    const base = typeof current === "string" && current ? current : String(nameLike(err.field) === "authprobe-test" ? "authprobe-test" : "test");
    return base.length >= len ? base : base.padEnd(len, "x");
  }
  if (/(?:greater|more|larger|bigger) than or equal to|at least|minimum|min\b|>=/.test(m) && !/char|length|size/.test(m)) {
    const n = numAfter(m, /(?:greater|more|larger|bigger) than or equal to\s*(-?\d+(?:\.\d+)?)|(?:at least|minimum(?: value)?|min)[^0-9-]*(-?\d+(?:\.\d+)?)|>=\s*(-?\d+(?:\.\d+)?)/);
    if (n !== null) return n;
  }
  if (/(?:greater|more|larger|bigger) than|\bgt\b|exclusive/.test(m) && !/char|length|size/.test(m)) {
    const n = numAfter(m, /(?:greater|more|larger|bigger) than\s*(-?\d+(?:\.\d+)?)|gt["':\s]+(-?\d+(?:\.\d+)?)/);
    return n === null ? 1 : n + 1;
  }
  if (/(?:less|smaller|lower) than or equal to|at most|maximum|max\b|<=/.test(m) && !/char|length|size/.test(m)) {
    const n = numAfter(m, /(?:less|smaller|lower) than or equal to\s*(-?\d+(?:\.\d+)?)|(?:at most|maximum(?: value)?|max)[^0-9-]*(-?\d+(?:\.\d+)?)|<=\s*(-?\d+(?:\.\d+)?)/);
    if (n !== null) return n;
  }
  if (/(?:less|smaller|lower) than|\blt\b/.test(m) && !/char|length|size/.test(m)) {
    const n = numAfter(m, /(?:less|smaller|lower) than\s*(-?\d+(?:\.\d+)?)|lt["':\s]+(-?\d+(?:\.\d+)?)/);
    return n === null ? 1 : n - 1;
  }
  if (/positive/.test(m)) return 1;
  if (/negative/.test(m)) return -1;
  if (/valid (?:integer|number)|numeric|\bnumber\b|\binteger\b|decimal|float|digits?/.test(m) && !/char|length/.test(m)) return 1;
  if (/\barray\b|\blist\b|collection/.test(m)) return current !== void 0 && Array.isArray(current) && current.length ? current : ["test"];
  if (/\bobject\b/.test(m)) return {};
  return nameLike(err.field);
}
function setDeep(obj, path, value) {
  const parts = path.split(".").filter(Boolean);
  if (!parts.length) return false;
  let cur = obj;
  for (let k = 0; k < parts.length - 1; k++) {
    const key = parts[k];
    const next = cur[key];
    if (next === void 0 || next === null || typeof next !== "object") {
      const holder = /^\d+$/.test(parts[k + 1]) ? [] : {};
      cur[key] = holder;
    }
    cur = cur[key];
  }
  const last = parts[parts.length - 1];
  const before = JSON.stringify(cur[last]);
  cur[last] = value;
  return before !== JSON.stringify(value);
}
var getDeep = (obj, path) => path.split(".").reduce((o, k) => o && typeof o === "object" ? o[k] : void 0, obj);
function patchBody(body, errors) {
  const next = body && typeof body === "object" && !Array.isArray(body) ? JSON.parse(JSON.stringify(body)) : {};
  const changed = [];
  for (const e of errors) if (setDeep(next, e.field, valueFor(e, getDeep(next, e.field)))) changed.push(e.field);
  return { body: next, changed };
}
function convertBody(jsonText, to) {
  let o;
  try {
    o = JSON.parse(jsonText);
  } catch {
    return null;
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return to.includes("json") ? jsonText : null;
  const rec = o;
  if (/x-www-form-urlencoded/.test(to)) return new URLSearchParams(Object.entries(rec).map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)])).toString();
  if (/xml/.test(to)) return `<?xml version="1.0"?><root>${Object.entries(rec).map(([k, v]) => `<${k}>${String(typeof v === "object" ? JSON.stringify(v) : v).replace(/[<&]/g, "")}</${k}>`).join("")}</root>`;
  if (/text\/plain/.test(to)) return jsonText;
  if (/json/.test(to)) return jsonText;
  return null;
}
var FALLBACK_TYPES = ["application/json", "application/x-www-form-urlencoded", "application/xml", "text/plain"];

// src/roles.ts
var ROLE_META = {
  id: "ROLE-001",
  title: "Role access matches the declared policy",
  description: "Each role is sent to every endpoint with its own token and the answer is compared with the access policy you declared for that role. A role that reaches an endpoint its policy denies is a privilege escalation (broken function-level authorization). A role that is refused where the policy allows it is reported as policy drift in the matrix.",
  severity: "high",
  cwe: ["CWE-285", "CWE-862", "CWE-863"],
  owasp: ["API5:2023 Broken Function Level Authorization"],
  references: ["https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/"],
  remediation: "Enforce the role check on the server for every route (a deny-by-default guard on the route or its router), keep one authoritative role-to-route policy, and return 403 for roles that lack access. Re-run the matrix after every change to roles or routes."
};
var METHODS2 = "GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS";
function normPath(p) {
  let out = p.replace(/\{[^}]*\}/g, "{}").replace(/(^|\/):[A-Za-z_][\w-]*/g, "$1{}");
  if (out.length > 1) out = out.replace(/\/+$/, "");
  return out;
}
var esc = (s) => s.replace(/[.+?^$()|[\]\\{}]/g, "\\$&");
function compileRule(rule) {
  const m = new RegExp(`^(${METHODS2})\\s+(.+)$`, "i").exec(rule.trim());
  const method = m ? m[1].toUpperCase() : void 0;
  let pat = (m ? m[2] : rule).trim();
  if (pat !== "*" && !pat.startsWith("/") && !pat.startsWith("*")) pat = `/${pat}`;
  pat = normPath(pat);
  const body = pat.split("*").map((piece) => esc(piece).replace(/\\\{\\\}/g, "[^/]+")).join(".*");
  return { method, re: new RegExp(`^${body}$`) };
}
function ruleMatches(rule, method, path) {
  const c = compileRule(rule);
  if (c.method && c.method !== method.toUpperCase()) return false;
  return c.re.test(normPath(path));
}
function expectedAccess(role, method, path) {
  if (role.deny.some((r) => ruleMatches(r, method, path))) return "deny";
  return role.allow.some((r) => ruleMatches(r, method, path)) ? "allow" : "deny";
}
var SIGN_IN_LOCATION = /(^|[/?=&_-])(log_?in|sign_?in|sso|auth(orize)?|authenticate|session\/new|account\/login)([/?=&_#.-]|$)/i;
var isSignInRedirect = (status, location) => status !== void 0 && status >= 300 && status < 400 && !!location && SIGN_IN_LOCATION.test(location);
function observedAccess(status, rules = {}) {
  if (status === void 0) return "unclear";
  if (status >= 200 && status < 300) return "allow";
  if (status === 401 || status === 403) return "deny";
  if (status >= 300 && status < 400) return rules.location && SIGN_IN_LOCATION.test(rules.location) ? "deny" : rules.allowRedirects ? "allow" : "unclear";
  if (rules.denyStatus?.includes(status)) return "deny";
  return "unclear";
}
function parseRolesFile(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    throw new Error(`roles file is not valid JSON: ${e.message}`);
  }
  const roles = doc?.roles;
  if (!roles || typeof roles !== "object" || Array.isArray(roles)) throw new Error('roles file needs a "roles" object, e.g. {"roles": {"admin": {"tokenEnv": "ADMIN_TOKEN", "allow": ["*"]}}}');
  const out = [];
  for (const [name, raw] of Object.entries(roles)) {
    if (!/^[A-Za-z0-9_.-]{1,40}$/.test(name)) throw new Error(`role name "${name}" must be 1-40 letters, digits, dots, dashes or underscores`);
    const r = raw;
    if (!r || typeof r !== "object") throw new Error(`role "${name}" must be an object`);
    const strings = (v, what) => {
      if (v === void 0) return [];
      if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || !x.trim())) throw new Error(`role "${name}": ${what} must be a list of non-empty strings`);
      return v.map((x) => x.trim());
    };
    if (typeof r.tokenEnv !== "string" && typeof r.tokenCmd !== "string") throw new Error(`role "${name}" needs "tokenEnv" (name of an environment variable) or "tokenCmd" (a command that prints a token)`);
    if (r.allow === void 0) throw new Error(`role "${name}" needs an "allow" list (use ["*"] for everything)`);
    const strMap = (v, what) => {
      if (v === void 0) return void 0;
      if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error(`role "${name}": ${what} must be an object of names to values`);
      return Object.fromEntries(Object.entries(v).map(([k, x]) => {
        if (typeof x !== "string" && typeof x !== "number") throw new Error(`role "${name}": ${what}.${k} must be a string or number`);
        return [k, String(x)];
      }));
    };
    const ids = strMap(r.ids, "ids");
    let samples;
    if (r.samples !== void 0) {
      if (!Array.isArray(r.samples)) throw new Error(`role "${name}": samples must be a list of {"match": "METHOD /path", ...}`);
      samples = r.samples.map((x, i) => {
        if (!x || typeof x !== "object" || typeof x.match !== "string" || !x.match.trim()) throw new Error(`role "${name}": samples[${i}] needs a "match" rule such as "GET /orders/{id}"`);
        if (x.path !== void 0 && (typeof x.path !== "string" || !x.path.startsWith("/"))) throw new Error(`role "${name}": samples[${i}].path must start with "/"`);
        return { match: x.match.trim(), ...x.path ? { path: x.path } : {}, ...x.ids ? { ids: strMap(x.ids, `samples[${i}].ids`) } : {}, ...x.query ? { query: strMap(x.query, `samples[${i}].query`) } : {}, ...x.body !== void 0 ? { body: typeof x.body === "string" ? x.body : JSON.stringify(x.body) } : {} };
      });
    }
    out.push({ ...ids ? { ids } : {}, ...samples ? { samples } : {}, name, tokenEnv: typeof r.tokenEnv === "string" ? r.tokenEnv : void 0, tokenCmd: typeof r.tokenCmd === "string" ? r.tokenCmd : void 0, allow: strings(r.allow, "allow"), deny: strings(r.deny, "deny") });
  }
  if (out.length === 0) throw new Error("roles file lists no roles");
  if (out.length > 12) throw new Error("at most 12 roles are supported");
  return out;
}
var rolePlaceholder = (name) => `$ROLE_${name.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_TOKEN`;
function roleRequest(role, method, path, requestPath) {
  const sample2 = role.samples?.find((x) => ruleMatches(x.match, method, path));
  const ids = { ...role.ids ?? {}, ...sample2?.ids ?? {} };
  let outPath = sample2?.path;
  if (!outPath && Object.keys(ids).length) {
    const t = path.split("/"), r = requestPath.split("/");
    outPath = t.length === r.length ? t.map((seg, i) => {
      const m = /^\{(\w+)\}$|^:(\w+)$/.exec(seg);
      const n = m && (m[1] ?? m[2]);
      return n && ids[n] !== void 0 ? encodeURIComponent(ids[n]) : r[i];
    }).join("/") : path.replace(/\{(\w+)\}/g, (m0, n) => ids[n] !== void 0 ? encodeURIComponent(ids[n]) : "1");
    if (outPath === requestPath) outPath = void 0;
  }
  if (!outPath && !sample2?.query && sample2?.body === void 0) return void 0;
  return { ...outPath ? { path: outPath } : {}, ...sample2?.query ? { query: sample2.query } : {}, ...sample2?.body !== void 0 ? { body: sample2.body } : {} };
}

// src/http.ts
function cookieMode(cfg, h) {
  if (!cfg.sessionCookie) return h;
  const out = {};
  for (const [k, v] of Object.entries(h)) {
    const m = k.toLowerCase() === "authorization" ? /^Bearer\s+(.*)$/i.exec(v) : null;
    if (m) out["cookie"] = `${cfg.sessionCookie}=${m[1]}`;
    else out[k] = v;
  }
  return out;
}
function withCsrf(cfg, method, h) {
  const c = cfg.csrf;
  if (!c || ["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) return h;
  const out = { ...h };
  const have = Object.keys(out).find((k) => k.toLowerCase() === "cookie");
  const pair = `${c.cookie}=${c.value}`;
  if (have) {
    if (!out[have].includes(`${c.cookie}=`)) out[have] = `${out[have]}; ${pair}`;
  } else out["cookie"] = pair;
  if (!Object.keys(out).some((k) => k.toLowerCase() === c.header.toLowerCase())) out[c.header] = c.value;
  return out;
}

// src/lifecycle.ts
import { randomBytes, randomUUID as randomUUID2 } from "node:crypto";
var OWASP_AUTH2 = "API2:2023 Broken Authentication";
var meta = (id, title, description, severity, cwe, owasp, references, remediation) => ({ id, title, description, severity, cwe, owasp, references, remediation });
var LIFECYCLE_META = {
  "SESS-001": meta("SESS-001", "A token stops working after logout", "A fresh token is used once, the logout route is called with it, and the token is used again. After logout every request with it must be refused. Uses a token minted by --token-cmd, so the token used for the rest of the run is not affected.", "high", ["CWE-613"], [OWASP_AUTH2], ["https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-expiration"], "Make logout revoke the token server-side (deny-list the token id until it expires, or keep sessions in a store and delete the session). Clearing it in the browser is not enough."),
  "SESS-002": meta("SESS-002", "A refresh token cannot be used twice", "A fresh refresh token is exchanged twice at the token endpoint. The second use must be refused (rotation with reuse detection, RFC 9700 section 4.14), otherwise a stolen refresh token gives lasting access that the owner cannot see.", "medium", ["CWE-613", "CWE-294"], [OWASP_AUTH2], ["https://datatracker.ietf.org/doc/html/rfc9700#section-4.14"], "Rotate refresh tokens on every use and treat the reuse of an old one as theft: revoke the whole token family."),
  "ENUM-001": meta("ENUM-001", "The existence of an id is not revealed", "With the token of a second user, an id that exists (and belongs to someone else) and an id that cannot exist are requested. If the two answers differ (for example 403 and 404), anyone with an account can find out which ids exist.", "medium", ["CWE-204", "CWE-203"], ["API1:2023 Broken Object Level Authorization"], ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#authentication-and-error-messages"], "Answer identically (usually 404, or 403 for both) when the caller may not see the object, whether or not it exists. Check ownership before looking up existence."),
  "ENUM-002": meta("ENUM-002", "Sign-in does not reveal which users exist", "An existing user with a wrong password and a user that does not exist are sent to the sign-in route. The status code and message must be the same. Only two failed attempts are made for the existing user.", "medium", ["CWE-204", "CWE-203"], [OWASP_AUTH2], ["https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#authentication-and-error-messages"], "Return one generic message and status for every failed sign-in, and keep the response time alike (hash a dummy password for unknown users)."),
  "OAUTH-001": meta("OAUTH-001", "The authorization endpoint accepts only registered redirect URIs", "The authorization endpoint is called with redirect URIs that look like the registered one (another host, a host with the registered one as a prefix). It must not redirect to them: the code or token would go to an attacker.", "high", ["CWE-601", "CWE-346"], [OWASP_AUTH2], ["https://datatracker.ietf.org/doc/html/rfc9700#section-4.1"], "Compare redirect URIs by exact string match against the registered list, and never redirect to an unregistered URI, not even with an error."),
  "OAUTH-002": meta("OAUTH-002", "PKCE is required", "An authorization request without a code challenge must be refused. Without PKCE a stolen authorization code can be redeemed by anyone.", "medium", ["CWE-345"], [OWASP_AUTH2], ["https://datatracker.ietf.org/doc/html/rfc9700#section-2.1.1"], "Require code_challenge (S256) for every authorization code request, for public and confidential clients."),
  "OAUTH-003": meta("OAUTH-003", "The state parameter is returned", "A request with a state value must come back with the same state, so the client can tie the response to its request and reject forged ones.", "low", ["CWE-352"], [OWASP_AUTH2], ["https://datatracker.ietf.org/doc/html/rfc6749#section-10.12"], "Return the state parameter unchanged in every authorization response, including errors."),
  "OAUTH-004": meta("OAUTH-004", "An authorization code works once", "The same authorization code is exchanged twice at the token endpoint. The second exchange must be refused, and the tokens issued from the first should be revoked (RFC 6749 section 4.1.2).", "high", ["CWE-294", "CWE-384"], [OWASP_AUTH2], ["https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.2"], "Make authorization codes single-use and short-lived; on a replay, reject it and revoke the tokens already issued from that code.")
};
async function call(cfg, method, url, o = {}) {
  const headers = { "user-agent": "authprobe", ...cfg.runId ? { "x-authprobe-run": cfg.runId } : {}, accept: "application/json, */*", ...cfg.extraHeaders ?? {}, ...o.headers ?? {} };
  if (o.body !== void 0) headers["content-type"] = o.ctype ?? "application/json";
  const sent = withCsrf(cfg, method, cookieMode(cfg, headers));
  try {
    const t0 = Date.now();
    const r = await fetch(url, { method, headers: sent, body: o.body, redirect: "manual", signal: AbortSignal.timeout(cfg.timeoutMs) });
    const text = (await r.text().catch(() => "")).slice(0, 2e4);
    const hdr = {};
    r.headers.forEach((v, k) => {
      hdr[k] = v;
    });
    return { status: r.status, headers: hdr, body: text, location: hdr["location"], ms: Date.now() - t0 };
  } catch (e) {
    return { headers: {}, body: "", error: e.message };
  }
}
var abs = (cfg, u) => /^https?:\/\//i.test(u) ? u : cfg.baseUrl.replace(/\/$/, "") + (u.startsWith("/") ? u : "/" + u);
var ok2 = (s) => s !== void 0 && s >= 200 && s < 300;
var bearer3 = (t) => ({ authorization: `Bearer ${t}` });
var blankAttr = (tag, attr) => tag.replace(new RegExp(`\\b${attr}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]*)`, "i"), `${attr}=""`);
var maskVolatile = (s) => s.replace(/<input\b[^>]*>/gi, (tag) => /\btype\s*=\s*["']?hidden\b/i.test(tag) ? blankAttr(tag, "value") : tag).replace(/<meta\b[^>]*>/gi, (tag) => /\bname\s*=\s*["']?[\w-]*(csrf|xsrf|token)/i.test(tag) ? blankAttr(tag, "content") : tag).replace(/[A-Za-z0-9_+/=-]{20,}/g, (m) => /\d/.test(m) && /[A-Za-z]/.test(m) ? "~" : m);
var shape = (s, hide) => maskVolatile(hide.reduce((x, h) => h ? x.split(h).join("") : x, s)).toLowerCase().replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/g, "#").replace(/\s+/g, " ").trim();
async function runLifecycle({ cfg, endpoints, wanted }) {
  const results = [];
  const ran = /* @__PURE__ */ new Set();
  const lc = cfg.lifecycle ?? { secrets: [] };
  const push = (id, endpoint, status, expected, actual, ev) => {
    ran.add(id);
    results.push({ scenarioId: id, endpoint, status, ...status === "FAIL" ? { severity: LIFECYCLE_META[id].severity } : {}, expected, actual, ...ev ? { evidence: ev } : {} });
  };
  const skip = (id, endpoint, why) => push(id, endpoint, "SKIP", "-", why);
  const cr = cfg.credentials;
  if (wanted("SESS-001") && (cfg.lifecycle?.logout || cfg.refreshToken)) {
    const id = "SESS-001";
    const logoutEp = lc.logout ? endpoints.find((e) => ruleMatches(lc.logout, e.method, e.path)) ?? (() => {
      const m = /^([A-Z]+)\s+(\S+)$/.exec(lc.logout.trim());
      return m ? { method: m[1], path: m[2], requestPath: m[2] } : void 0;
    })() : endpoints.find((e) => /(^|[/_-])(log_?out|sign_?out|log_?off|sign_?off)([/_?-]|$)/i.test(e.path) && !e.relativeTo);
    if (!logoutEp) {
      if (lc.logout) skip(id, "(session)", `the logout route "${lc.logout}" was not understood; use "METHOD /path"`);
    } else if (!cfg.refreshToken) skip(id, `${logoutEp.method} ${logoutEp.path}`, "a disposable token is needed (--token-cmd prints a fresh one), otherwise logging out would end the token used for the rest of the run");
    else if (!["GET", "HEAD", "OPTIONS"].includes(logoutEp.method) && !cfg.includeMutating) skip(id, `${logoutEp.method} ${logoutEp.path}`, "logout is a state-changing request; add --include-mutating (on by default for localhost)");
    else {
      const label = `${logoutEp.method} ${logoutEp.path}`;
      const token = await cfg.refreshToken("valid").catch(() => void 0);
      if (!token) skip(id, label, "a disposable token is needed (--token-cmd prints a fresh one each time it runs), otherwise logging out would end the token used for the rest of the run");
      else {
        lc.secrets.push(token);
        const candidates = endpoints.filter((e) => e.method === "GET" && !e.public && !e.relativeTo && !/\{[^}]+\}/.test(e.path) && e !== logoutEp).slice(0, 8);
        let using;
        const asApi = { ...bearer3(token), accept: Object.entries(cfg.extraHeaders ?? {}).find(([k]) => k.toLowerCase() === "accept")?.[1] ?? "application/json" };
        for (const c of candidates) {
          const r = await call(cfg, "GET", abs(cfg, c.requestPath), { headers: asApi });
          if (ok2(r.status)) {
            using = c;
            break;
          }
        }
        if (!using) skip(id, label, "no GET endpoint accepted the fresh token, so there is nothing to compare before and after logout");
        else {
          const out = await call(cfg, logoutEp.method, abs(cfg, logoutEp.requestPath ?? logoutEp.path), { headers: asApi, ...logoutEp.method === "GET" ? {} : { body: "{}" } });
          const again = await call(cfg, "GET", abs(cfg, using.requestPath), { headers: asApi });
          const ev = { method: "GET", url: abs(cfg, using.requestPath), status: again.status, note: `logout answered ${out.status ?? out.error}` };
          if (out.status === void 0 || out.status >= 500) push(id, label, "ERROR", "logout accepted", `logout request failed (${out.error ?? "HTTP " + out.status}); cannot judge`, ev);
          else if (out.status === 400 || out.status === 422) push(id, label, "ERROR", "logout accepted", `logout answered HTTP ${out.status}: it probably needs a body such as the refresh token; the token was not logged out`, ev);
          else if (out.status === 401 || out.status === 403 || out.status === 404) push(id, label, "SKIP", "-", `logout answered HTTP ${out.status} with the fresh token, so it was not logged out`, ev);
          else if (again.status === 401 || again.status === 403) push(id, label, "PASS", "the token is refused after logout", `HTTP ${again.status} on ${using.method} ${using.path} after logout (it answered 2xx before)`, ev);
          else if (isSignInRedirect(again.status, again.location)) push(id, label, "PASS", "the token is refused after logout", `HTTP ${again.status} redirect to the sign-in page (${again.location}) on ${using.method} ${using.path} after logout (it answered 2xx before)`, ev);
          else if (ok2(again.status)) push(id, label, "FAIL", "the token is refused after logout", `${using.method} ${using.path} still answers HTTP ${again.status} with the token after logout answered HTTP ${out.status}: the token was not revoked`, ev);
          else push(id, label, "ERROR", "the token is refused after logout", `HTTP ${again.status ?? again.error} on ${using.method} ${using.path} after logout; not conclusive`, ev);
        }
      }
    }
  }
  if (wanted("SESS-002") && lc.refreshTokenCmd?.length) {
    const id = "SESS-002";
    const url = lc.refreshUrl;
    if (!url) skip(id, "(token endpoint)", "the token endpoint is unknown; give --refresh-url or --token-url");
    else {
      let r1;
      try {
        r1 = await tokenFromCommand(lc.refreshTokenCmd);
        lc.secrets.push(r1);
      } catch (e) {
        skip(id, `POST ${url}`, `the refresh token command failed: ${e.message}`);
      }
      if (r1) {
        const form = (rt) => new URLSearchParams({ grant_type: "refresh_token", refresh_token: rt, ...lc.clientId ? { client_id: lc.clientId } : {} }).toString();
        const a = await call(cfg, "POST", abs(cfg, url), { body: form(r1), ctype: "application/x-www-form-urlencoded" });
        const fresh = (() => {
          try {
            const j = JSON.parse(a.body);
            if (j.access_token) lc.secrets.push(j.access_token);
            if (j.refresh_token) lc.secrets.push(j.refresh_token);
            return j;
          } catch {
            return void 0;
          }
        })();
        const b = await call(cfg, "POST", abs(cfg, url), { body: form(r1), ctype: "application/x-www-form-urlencoded" });
        const ev = { method: "POST", url: abs(cfg, url), status: b.status, note: `first use answered ${a.status ?? a.error}` };
        if (!ok2(a.status)) push(id, `POST ${url}`, "ERROR", "the first use succeeds", `the first use of the refresh token was refused (HTTP ${a.status ?? a.error}); check --refresh-token-cmd and --client-id`, ev);
        else if (ok2(b.status)) push(id, `POST ${url}`, "FAIL", "the second use is refused", `the same refresh token was accepted a second time (HTTP ${b.status})${fresh?.refresh_token ? " although a new refresh token had been issued" : ""}: no rotation or reuse detection`, ev);
        else push(id, `POST ${url}`, "PASS", "the second use is refused", `HTTP ${b.status} on the second use`, ev);
      }
    }
  }
  if (wanted("ENUM-001") && cr.valid && cr.otherUser) {
    const id = "ENUM-001";
    const fake = (sample2) => /^\d+$/.test(sample2) ? "987654321" : /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(sample2) ? randomUUID2() : /^[0-9a-f]{24}$/i.test(sample2) ? randomBytes(12).toString("hex") : `authprobe-none-${randomBytes(4).toString("hex")}`;
    const idLike = (s) => /^\d+$/.test(s) || /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(s) || /^[0-9a-f]{16,}$/i.test(s) || /[0-9]/.test(s) && s.length >= 6;
    const concrete = endpoints.filter((e) => e.method === "GET" && e.owned && !e.public).map((e) => {
      const segs = e.requestPath.split("?")[0].split("/");
      let i = -1;
      for (let k = segs.length - 1; k > 0; k--) if (idLike(segs[k])) {
        i = k;
        break;
      }
      return i < 0 ? void 0 : { e, i };
    }).filter((x) => !!x);
    const templated = endpoints.filter((e) => e.method === "GET" && !e.public && !e.relativeTo && !e.owned && (e.path.match(/\{\w+\}|\/:\w+/g) ?? []).length === 1).map((e) => ({ e, i: e.path.split("/").findIndex((s) => /^\{\w+\}$|^:\w+$/.test(s)) }));
    const cands = [...concrete, ...templated].slice(0, 16);
    for (const { e, i } of cands) {
      const label = `${e.method} ${e.owned ? e.requestPath : e.path}`;
      const sample2 = e.requestPath.split("/")[i] ?? "1";
      const mine = await call(cfg, "GET", abs(cfg, e.requestPath), { headers: bearer3(cr.valid) });
      if (!ok2(mine.status)) continue;
      const other = await call(cfg, "GET", abs(cfg, e.requestPath), { headers: bearer3(cr.otherUser) });
      const missingPath = e.requestPath.split("/").map((s, k) => k === i ? encodeURIComponent(fake(sample2)) : s).join("/");
      const none = await call(cfg, "GET", abs(cfg, missingPath), { headers: bearer3(cr.otherUser) });
      const ev = { method: "GET", url: abs(cfg, e.requestPath), status: other.status, note: `made-up id answered ${none.status ?? none.error}` };
      if (other.status === void 0 || none.status === void 0) continue;
      if (ok2(other.status)) {
        push(id, label, "SKIP", "-", "the second user can read the sample object (see the BOLA checks); an existence oracle cannot be judged here", ev);
        continue;
      }
      if ([401, 403, 404].includes(other.status) && [401, 403, 404].includes(none.status) && other.status !== none.status) push(id, label, "FAIL", "the same answer for an existing foreign id and a made-up id", `an existing id owned by someone else answers HTTP ${other.status}, a made-up id answers HTTP ${none.status}: the status reveals which ids exist`, ev);
      else if (other.status === none.status || shape(other.body, [sample2]) === shape(none.body, [sample2])) push(id, label, "PASS", "the same answer for an existing foreign id and a made-up id", `both answer HTTP ${other.status}${other.status !== none.status ? ` / ${none.status} with the same message` : ""}`, ev);
      else push(id, label, "SKIP", "-", `answers differ (${other.status} and ${none.status}) in a way that does not look like an existence oracle`, ev);
    }
  }
  if (wanted("ENUM-001") && cr.valid && cr.otherUser && !results.some((x) => x.scenarioId === "ENUM-001")) skip("ENUM-001", "(routes with an id)", 'no GET route with one id parameter answered 2xx for the main token with its sample id, so there was no real object to compare; list real ids with --owned-resources ("GET /records/<real id>" lines; they are used directly)');
  if (wanted("ENUM-002") && lc.login) {
    const id = "ENUM-002";
    const L = lc.login;
    const url = abs(cfg, L.url);
    const label = `POST ${L.url}`;
    const send2 = (user) => {
      const fields = { [L.userField]: user, [L.passwordField]: `authprobe-wrong-${randomBytes(4).toString("hex")}` };
      return L.form ? call(cfg, "POST", url, { body: new URLSearchParams(fields).toString(), ctype: "application/x-www-form-urlencoded" }) : call(cfg, "POST", url, { body: JSON.stringify(fields) });
    };
    const rnd = randomBytes(4).toString("hex");
    const unknown = L.user.includes("@") ? `authprobe-nouser-${rnd}@${L.user.split("@").pop()}` : /^\d+$/.test(L.user) ? String(10 ** (L.user.length - 1) + parseInt(rnd, 16) % (9 * 10 ** (L.user.length - 1))) : `authprobe-nouser-${rnd}`;
    const known = await send2(L.user);
    const none = await send2(unknown);
    const ev = { method: "POST", url, status: known.status, note: `unknown user answered ${none.status ?? none.error}` };
    const blocked = (r) => r.status === 419 || r.status === 415 || r.status === 400 || r.status === 422 || r.status === 403 && /csrf|xsrf|forgery|token mismatch|origin|referer/i.test(r.body + JSON.stringify(r.headers));
    if (known.status === void 0 || none.status === void 0) push(id, label, "ERROR", "the same answer", `request failed (${known.error ?? none.error})`, ev);
    else if (ok2(known.status) && /"(auth_token|access_token|id_token|token|jwt|session)"\s*:\s*"/i.test(known.body)) push(id, label, "SKIP", "-", "the wrong password was accepted for the existing user; this is not an enumeration question (see the other checks)", ev);
    else if (known.status === 429 || none.status === 429) push(id, label, "SKIP", "-", "the sign-in is rate limited; run it again later", ev);
    else if (blocked(known) && blocked(none)) push(id, label, "SKIP", "-", `inconclusive: both attempts were stopped before the password was checked (HTTP ${known.status} and ${none.status}: CSRF or input validation). Pass --csrf-cookie / --login-fields so the request reaches the credential check`, ev);
    else if (known.status !== none.status) push(id, label, "FAIL", "the same status for an unknown user and a wrong password", `an existing user answers HTTP ${known.status}, an unknown user HTTP ${none.status}`, ev);
    else if (shape(known.body, [L.user, "authprobe-wrong"]) !== shape(none.body, [unknown, "authprobe-wrong"])) push(id, label, "FAIL", "the same message for an unknown user and a wrong password", `both answer HTTP ${known.status} but the message differs`, ev);
    else {
      const tries = lc.timingTries ?? 3;
      const kt = known.ms !== void 0 ? [known.ms] : [];
      const nt = none.ms !== void 0 ? [none.ms] : [];
      for (let k = 1; k < tries; k++) {
        const a = await send2(L.user);
        const b = await send2(unknown);
        if (a.ms !== void 0 && a.status === known.status) kt.push(a.ms);
        if (b.ms !== void 0 && b.status === none.status) nt.push(b.ms);
      }
      const med = (x) => {
        const s = [...x].sort((p, q) => p - q);
        return s[Math.floor(s.length / 2)];
      };
      if (kt.length >= 2 && nt.length >= 2) {
        const mk3 = med(kt);
        const mn = med(nt);
        const hi = Math.max(mk3, mn);
        const lo = Math.max(1, Math.min(mk3, mn));
        if (hi / lo >= 3 && hi - lo >= 20) {
          push(id, label, "FAIL", "the same response time for an unknown user and a wrong password", `same status and message, but the median time differs: ${mk3} ms for an existing user, ${mn} ms for an unknown user (${kt.length} attempts each)`, ev);
        } else push(id, label, "PASS", "the same answer for an unknown user and a wrong password", `both answer HTTP ${known.status} with the same message; median time ${mk3} ms and ${mn} ms`, ev);
      } else push(id, label, "PASS", "the same answer for an unknown user and a wrong password", `both answer HTTP ${known.status} with the same message (timing not compared)`, ev);
    }
  }
  const oa = lc.oauth;
  if (oa && ["OAUTH-001", "OAUTH-002", "OAUTH-003"].some(wanted)) {
    const auth = (o) => {
      const q = new URLSearchParams({ response_type: "code", client_id: oa.clientId, redirect_uri: o.redirect ?? oa.redirectUri, scope: "openid", ...o.state ? { state: o.state } : {}, ...o.challenge === false ? {} : { code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", code_challenge_method: "S256" } });
      const u = abs(cfg, oa.authorizeUrl);
      return call(cfg, "GET", u + (u.includes("?") ? "&" : "?") + q.toString(), { headers: { ...cr.valid && oa.useToken ? bearer3(cr.valid) : {}, ...cfg.sessionCookie ? { cookie: cfg.sessionCookie } : {} } });
    };
    const label = `GET ${oa.authorizeUrl}`;
    const goesTo = (r, prefix) => !!r.location && r.location.startsWith(prefix);
    const base = await auth({ state: "authprobe-s0" });
    const baseEv = { method: "GET", url: abs(cfg, oa.authorizeUrl), status: base.status };
    const baseOk = base.status !== void 0 && base.status >= 200 && base.status < 400;
    if (!baseOk) {
      for (const id of ["OAUTH-001", "OAUTH-002", "OAUTH-003"]) if (wanted(id)) push(id, label, "ERROR", "a valid authorization request is accepted", `the baseline request with the registered client and redirect URI answered HTTP ${base.status ?? base.error}; check --oauth-client-id, --oauth-redirect-uri and --oauth-authorize-url`, baseEv);
    } else {
      const loggedIn = goesTo(base, oa.redirectUri);
      if (wanted("OAUTH-001")) {
        const u = new URL(oa.redirectUri);
        const variants = [`https://evil.example/${u.pathname.replace(/^\//, "")}`, `${u.protocol}//${u.host}.evil.example${u.pathname}`, `${u.protocol}//evil.example@${u.host}${u.pathname}`];
        let bad;
        let inconclusive = 0;
        for (const v of variants) {
          const r = await auth({ redirect: v });
          if (r.location && (r.location.startsWith(v.split("?")[0]) || /^https?:\/\/evil\.example/i.test(r.location) || new URL(r.location, abs(cfg, oa.authorizeUrl)).hostname.endsWith(".evil.example"))) {
            bad = { v, r };
            break;
          }
          if (!r.status || r.status < 300 || r.status >= 400) {
            if (r.status && r.status < 300 && /error|invalid|mismatch/i.test(r.body)) continue;
            if (r.status && r.status < 300) inconclusive++;
          }
        }
        if (bad) push("OAUTH-001", label, "FAIL", "an unregistered redirect URI is never redirected to", `the authorization endpoint redirected to a look-alike redirect URI (${new URL(bad.v).host}) with HTTP ${bad.r.status}${/[?&]code=/.test(bad.r.location ?? "") ? ", including an authorization code" : ""}`, { method: "GET", url: abs(cfg, oa.authorizeUrl), status: bad.r.status, note: `redirect_uri=${bad.v}` });
        else if (inconclusive === variants.length && !loggedIn) push("OAUTH-001", label, "SKIP", "-", "the endpoint answers 200 for look-alike redirect URIs without refusing them, probably a sign-in page that checks later; run with a signed-in session (--session-cookie) to settle it", baseEv);
        else push("OAUTH-001", label, "PASS", "an unregistered redirect URI is never redirected to", `${variants.length} look-alike redirect URIs were refused or not redirected to`, baseEv);
      }
      if (wanted("OAUTH-002")) {
        const r = await auth({ challenge: false });
        if (goesTo(r, oa.redirectUri) && /[?&]code=/.test(r.location)) push("OAUTH-002", label, "FAIL", "a request without a code challenge is refused", "the endpoint issued an authorization code to a request without code_challenge: PKCE is not required", { method: "GET", url: abs(cfg, oa.authorizeUrl), status: r.status });
        else if (/[?&]error=/.test(r.location ?? "") || r.status !== void 0 && r.status >= 400 && r.status < 500) push("OAUTH-002", label, "PASS", "a request without a code challenge is refused", `HTTP ${r.status}${r.location ? " with an error redirect" : ""}`, { method: "GET", url: abs(cfg, oa.authorizeUrl), status: r.status });
        else push("OAUTH-002", label, "SKIP", "-", "no code was issued and no error was returned (a sign-in is probably needed first); run with a signed-in session (--session-cookie or --oauth-use-token)", { method: "GET", url: abs(cfg, oa.authorizeUrl), status: r.status });
      }
      if (wanted("OAUTH-003")) {
        const s = `authprobe-${randomBytes(3).toString("hex")}`;
        const r = await auth({ state: s });
        if (goesTo(r, oa.redirectUri)) {
          if (r.location.includes(`state=${s}`)) push("OAUTH-003", label, "PASS", "the state value is returned unchanged", "the redirect carries the same state", { method: "GET", url: abs(cfg, oa.authorizeUrl), status: r.status });
          else push("OAUTH-003", label, "FAIL", "the state value is returned unchanged", "the redirect to the client does not carry the state that was sent", { method: "GET", url: abs(cfg, oa.authorizeUrl), status: r.status });
        } else push("OAUTH-003", label, "SKIP", "-", "the endpoint did not redirect back to the client (a sign-in is probably needed first); run with a signed-in session", { method: "GET", url: abs(cfg, oa.authorizeUrl), status: r.status });
      }
    }
  }
  if (oa && wanted("OAUTH-004") && oa.codeCmd?.length) {
    const id = "OAUTH-004";
    const tokenUrl = oa.tokenUrl;
    const label = `POST ${tokenUrl ?? "(token endpoint)"}`;
    if (!tokenUrl) skip(id, label, "the token endpoint is unknown; give --oauth-token-url");
    else {
      let code;
      try {
        code = await tokenFromCommand(oa.codeCmd);
        lc.secrets.push(code);
      } catch (e) {
        skip(id, label, `the code command failed: ${e.message}`);
      }
      if (code) {
        const form = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: oa.redirectUri, client_id: oa.clientId, ...oa.verifier ? { code_verifier: oa.verifier } : {} }).toString();
        const a = await call(cfg, "POST", abs(cfg, tokenUrl), { body: form, ctype: "application/x-www-form-urlencoded" });
        try {
          const j = JSON.parse(a.body);
          for (const k of ["access_token", "refresh_token", "id_token"]) if (j[k]) lc.secrets.push(j[k]);
        } catch {
        }
        const b = await call(cfg, "POST", abs(cfg, tokenUrl), { body: form, ctype: "application/x-www-form-urlencoded" });
        const ev = { method: "POST", url: abs(cfg, tokenUrl), status: b.status, note: `first exchange answered ${a.status ?? a.error}` };
        if (!ok2(a.status)) push(id, label, "ERROR", "the first exchange succeeds", `the first exchange was refused (HTTP ${a.status ?? a.error}); check the code command, --oauth-redirect-uri and --oauth-code-verifier`, ev);
        else if (ok2(b.status)) push(id, label, "FAIL", "the second exchange is refused", `the same authorization code was exchanged a second time (HTTP ${b.status})`, ev);
        else push(id, label, "PASS", "the second exchange is refused", `HTTP ${b.status} on the second exchange`, ev);
      }
    }
  }
  return { results, metas: [...ran].sort().map((i) => LIFECYCLE_META[i]) };
}

// src/flows.ts
import { randomBytes as randomBytes2 } from "node:crypto";
var FLOW_META = {
  id: "FLOW-001",
  title: "Multi-step authorization flow behaves as written",
  severity: "high",
  cwe: ["CWE-639", "CWE-285"],
  owasp: ["API1:2023 Broken Object Level Authorization", "API5:2023 Broken Function Level Authorization"],
  description: "Steps written by the user are replayed in order with the credentials each step names. A step that does not meet its expectation, typically a second user being allowed to act on what the first created, is a finding.",
  references: ["https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/"],
  remediation: "Check on the server that the caller owns or may act on the object named in the request, on every route that takes an object id, not only on the route that lists objects."
};
var SEVS = ["critical", "high", "medium", "low", "info"];
function parseFlows(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`flows file is not valid JSON: ${e.message}`);
  }
  const list = raw?.flows;
  if (!Array.isArray(list) || !list.length) throw new Error('flows file must be {"flows": [ {"name": ..., "steps": [...]} ]}');
  return list.map((f, i) => {
    const name = typeof f.name === "string" && f.name.trim() ? f.name.trim() : `flow ${i + 1}`;
    if (!Array.isArray(f.steps) || !f.steps.length) throw new Error(`flow "${name}": steps must be a non-empty list`);
    if (f.severity !== void 0 && !SEVS.includes(String(f.severity))) throw new Error(`flow "${name}": severity must be one of ${SEVS.join(", ")}`);
    const steps = f.steps.map((s, k) => {
      const where = `flow "${name}" step ${k + 1}`;
      const m = typeof s.request === "string" ? /^([A-Za-z]+)\s+(\/\S*)$/.exec(s.request.trim()) : null;
      if (!m) throw new Error(`${where}: "request" must look like "GET /path"`);
      if (typeof s.as !== "string" || !s.as) throw new Error(`${where}: "as" is required (main, other, none or a role name)`);
      const exp = s.expect;
      if (exp !== void 0 && !(typeof exp === "number" || Array.isArray(exp) && exp.every((x) => typeof x === "number") || typeof exp === "string" && /^(\dxx|denied|hidden)$/.test(exp))) throw new Error(`${where}: "expect" must be a status, a list of statuses, "2xx", "denied" or "hidden"`);
      if (!exp && !s.setup && !s.cleanup && !s.bodyContains && !s.bodyNotContains) throw new Error(`${where}: a step needs "expect" (or is marked "setup" or "cleanup")`);
      const strs = (v) => v === void 0 ? void 0 : Array.isArray(v) ? v.map(String) : [String(v)];
      return { as: s.as, method: m[1].toUpperCase(), path: m[2], ...s.body !== void 0 ? { body: s.body } : {}, ...s.form ? { form: s.form } : {}, ...s.query ? { query: s.query } : {}, ...s.headers ? { headers: s.headers } : {}, ...exp !== void 0 ? { expect: exp } : {}, ...strs(s.bodyContains) ? { bodyContains: strs(s.bodyContains) } : {}, ...strs(s.bodyNotContains) ? { bodyNotContains: strs(s.bodyNotContains) } : {}, ...s.capture ? { capture: s.capture } : {}, ...s.setup ? { setup: true } : {}, ...s.cleanup ? { cleanup: true } : {} };
    });
    return { name, severity: f.severity ?? "high", ...typeof f.description === "string" ? { description: f.description } : {}, steps };
  });
}
var meets = (expect, status) => {
  if (status === void 0) return false;
  if (typeof expect === "number") return status === expect;
  if (Array.isArray(expect)) return expect.includes(status);
  if (expect === "denied") return status === 401 || status === 403;
  if (expect === "hidden") return status === 401 || status === 403 || status === 404;
  if (typeof expect === "string" && /^\dxx$/.test(expect)) return Math.floor(status / 100) === Number(expect[0]);
  return true;
};
var describeExpect = (e) => e === void 0 ? "any answer" : Array.isArray(e) ? e.join(" or ") : e === "denied" ? "401 or 403" : e === "hidden" ? "401, 403 or 404" : String(e);
var fill = (s, vars) => s.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, n) => vars[n] !== void 0 ? vars[n] : m);
var deep = (v, vars) => typeof v === "string" ? fill(v, vars) : Array.isArray(v) ? v.map((x) => deep(x, vars)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, vars)])) : v;
var SECRETISH = /token|secret|key|password|passwd|code|session|jwt|credential/i;
function captureFrom(spec, r) {
  const [kind, ...rest] = spec.split(":");
  const arg = rest.join(":");
  if (kind === "header") return r.headers[arg.toLowerCase()];
  if (kind === "regex") {
    try {
      const m = new RegExp(arg).exec(r.body);
      return m ? m[1] ?? m[0] : void 0;
    } catch {
      return void 0;
    }
  }
  if (kind === "json") {
    try {
      let v = JSON.parse(r.body);
      for (const k of arg.split(".")) {
        if (v === null || typeof v !== "object") return void 0;
        v = v[k];
      }
      return v === void 0 || v === null || typeof v === "object" ? void 0 : String(v);
    } catch {
      return void 0;
    }
  }
  return void 0;
}
async function runFlows(cfg, flows, secrets) {
  const results = [];
  const cr = cfg.credentials;
  const fresh = /* @__PURE__ */ new Map();
  const tokenFor = (who) => {
    if (who === "none") return {};
    if (fresh.has(who)) return { token: fresh.get(who) };
    if (who === "main") return cr.valid ? { token: cr.valid } : { missing: "main (--token-env or --token-cmd)" };
    if (who === "other") return cr.otherUser ? { token: cr.otherUser } : { missing: "other (--other-user-token-env)" };
    const role = cfg.roles?.find((r) => r.name === who);
    return role ? { token: role.token } : { missing: `role "${who}" (--roles)` };
  };
  for (const flow of flows) {
    const endpoint = `flow: ${flow.name}`;
    const push = (status, expected, actual, ev) => {
      results.push({ scenarioId: "FLOW-001", endpoint, status, ...status === "FAIL" ? { severity: flow.severity } : {}, expected, actual, ...ev ? { evidence: ev } : {} });
    };
    const writes = flow.steps.some((s) => !["GET", "HEAD", "OPTIONS"].includes(s.method));
    if (writes && !cfg.includeMutating) {
      push("SKIP", "-", "the flow sends state-changing requests; add --include-mutating (on by default for localhost)");
      continue;
    }
    const need = flow.steps.map((s) => tokenFor(s.as).missing).find(Boolean);
    if (need) {
      push("SKIP", "-", `needs credentials that were not given: ${need}`);
      continue;
    }
    fresh.clear();
    for (const who of new Set(flow.steps.map((s) => s.as).filter((w) => w !== "none" && w !== "other"))) {
      const t = cfg.refreshToken ? await cfg.refreshToken(who === "main" ? "valid" : who).catch(() => void 0) : void 0;
      if (t) {
        fresh.set(who, t);
        secrets.push(t);
      }
    }
    const vars = { rand: randomBytes2(4).toString("hex") };
    let outcome;
    const run3 = async (s, index) => {
      const { token } = tokenFor(s.as);
      const query = s.query ? new URLSearchParams(Object.fromEntries(Object.entries(s.query).map(([k, v]) => [k, fill(String(v), vars)]))).toString() : "";
      const path = fill(s.path, vars) + (query ? (s.path.includes("?") ? "&" : "?") + query : "");
      const url = abs(cfg, path);
      const headers = { ...token ? bearer3(token) : {}, ...Object.fromEntries(Object.entries(s.headers ?? {}).map(([k, v]) => [k.toLowerCase(), fill(String(v), vars)])) };
      const body = s.form ? new URLSearchParams(Object.fromEntries(Object.entries(s.form).map(([k, v]) => [k, fill(String(v), vars)]))).toString() : s.body === void 0 ? void 0 : typeof s.body === "string" ? fill(s.body, vars) : JSON.stringify(deep(s.body, vars));
      const r = await call(cfg, s.method, url, { headers, ...body !== void 0 ? { body, ctype: s.form ? "application/x-www-form-urlencoded" : "application/json" } : {} });
      void index;
      return { ...r, url };
    };
    for (const [i, s] of flow.steps.entries()) {
      if (s.cleanup) continue;
      const r = await run3(s, i);
      const label = `step ${i + 1} (${s.as}: ${s.method} ${fill(s.path, vars)})`;
      const ev = { method: s.method, url: r.url, status: r.status, note: label };
      for (const [name, spec] of Object.entries(s.capture ?? {})) {
        const v = captureFrom(spec, r);
        if (v !== void 0) {
          vars[name] = v;
          if (SECRETISH.test(name)) secrets.push(v);
        }
      }
      if (r.status === void 0) {
        outcome = { status: "ERROR", expected: describeExpect(s.expect), actual: `${label} failed: ${r.error}`, ev };
        break;
      }
      const statusOk = s.expect === void 0 || meets(s.expect, r.status);
      const missingBody = (s.bodyContains ?? []).filter((x) => !r.body.includes(fill(x, vars)));
      const leakedBody = (s.bodyNotContains ?? []).filter((x) => r.body.includes(fill(x, vars)));
      if (statusOk && !missingBody.length && !leakedBody.length) continue;
      const refusedAs = !statusOk && s.as !== "none" && !fresh.has(s.as) && (r.status === 401 || isSignInRedirect(r.status, r.headers["location"]));
      const why = (!statusOk ? `answered HTTP ${r.status}${isSignInRedirect(r.status, r.headers["location"]) ? ` (redirect to ${r.headers["location"]})` : ""}, expected ${describeExpect(s.expect)}` : leakedBody.length ? `the answer contains "${leakedBody[0]}", which it must not` : `the answer does not contain "${missingBody[0]}"`) + (refusedAs ? `. If the ${s.as} token or session had expired by the time the flows ran, this is not a real result; ${s.as === "main" ? "use --token-cmd" : `give role "${s.as}" a tokenCmd`} so authprobe fetches a fresh token before each flow` : "");
      if (s.setup) outcome = { status: "ERROR", expected: describeExpect(s.expect), actual: `the scene could not be set: ${label} ${why}`, ev };
      else outcome = { status: "FAIL", expected: describeExpect(s.expect), actual: `${label} ${why}`, ev };
      break;
    }
    for (const [i, s] of flow.steps.entries()) if (s.cleanup) await run3(s, i).catch(() => void 0);
    outcome ??= { status: "PASS", expected: "every step meets its expectation", actual: `${flow.steps.filter((s) => !s.cleanup).length} step(s) behaved as written` };
    push(outcome.status, outcome.expected, outcome.actual, outcome.ev);
  }
  return { results, metas: results.length ? [FLOW_META] : [] };
}

// src/runner.ts
var VERSION = true ? "0.12.3" : JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
var SAFE_METHODS = /* @__PURE__ */ new Set(["GET", "HEAD", "OPTIONS"]);
var INCONCLUSIVE_STATUS = /* @__PURE__ */ new Set([404, 405, 410]);
var NEEDS_BASELINE = /* @__PURE__ */ new Set(["AUTH-003", "AUTH-004", "AUTH-005", "AUTH-006", "AUTH-007", "AUTH-008", "AUTH-012", "AUTH-015", "AUTH-016", "AUTH-017", "AUTH-018", "AUTH-019", "AUTH-021", "AUTH-024", "AUTHZ-001", "AUTHZ-002", "AUTHZ-003", "AUTHZ-004", "AUTHZ-005", "AUTHZ-006", "JWTX-001", "CHAN-001", "CACHE-001", "MASS-001", "TENANT-001"]);
var KEEP_WHEN_OPEN = /* @__PURE__ */ new Set(["AUTH-001", "AUTH-013", "AUTH-014", "HDR-001", "LEAK-001", "LEAK-002", "CACHE-001", "RATE-001", "RESP-001", "TLS-001", "PUBLIC-001", "CORS-001", "PAYLOAD-001", "INJ-001", "MASS-001", "TENANT-001"]);
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var EXPECT_TEXT = {
  reject: "HTTP 401 or 403",
  forbidden: "HTTP 403 (401 accepted)",
  "not-success": "any non-2xx response"
};
function verdict(expect, status, accept400 = false) {
  if (expect === "not-success") return status < 200 || status >= 300;
  if (expect === "forbidden") return status === 401 || status === 403;
  return status === 401 || status === 403 || accept400 && status === 400;
}
var VALIDATION_STATUS = /* @__PURE__ */ new Set([400, 422]);
function rawSend(full, method, pairs, body, contentType, timeoutMs) {
  return new Promise((resolve3) => {
    let u;
    try {
      u = new URL(full);
    } catch (e) {
      resolve3({ url: full, error: e.message });
      return;
    }
    const flat = ["Host", u.host, "User-Agent", `authprobe/${VERSION}`, "Accept", "application/json", "Connection", "close"];
    for (const [k, v] of pairs) flat.push(k, v);
    if (body !== void 0) flat.push("Content-Type", contentType ?? "application/json", "Content-Length", String(Buffer.byteLength(body)));
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request({ hostname: u.hostname, port: u.port || void 0, path: u.pathname + u.search, method, headers: flat, timeout: timeoutMs }, (res) => {
      const chunks = [];
      let n = 0;
      res.on("data", (c) => {
        if (n < 4096) {
          chunks.push(c);
          n += c.length;
        }
      });
      res.on("end", () => {
        const headers = {};
        for (const [k, v] of Object.entries(res.headers)) headers[k.toLowerCase()] = Array.isArray(v) ? v.join(", ") : String(v ?? "");
        resolve3({ status: res.statusCode, url: full, headers, body: Buffer.concat(chunks).toString("utf8").slice(0, 4096) });
      });
    });
    req.on("timeout", () => req.destroy(new Error("request timed out")));
    req.on("error", (e) => resolve3({ url: full, error: e.message }));
    if (body !== void 0) req.write(body);
    req.end();
  });
}
var BODY_METHODS3 = ["POST", "PUT", "PATCH"];
function requestHeaders(cfg, e) {
  const out = {};
  if (cfg.autoHeaders !== false) for (const h of e.requiredHeaders ?? []) out[h.toLowerCase()] = "authprobe-test";
  for (const [k, v] of Object.entries(cfg.extraHeaders ?? {})) out[k.toLowerCase()] = v;
  return out;
}
function planRequest(cfg, e, p) {
  let full = (p.baseUrl ?? cfg.baseUrl).replace(/\/$/, "") + (p.path ?? e.requestPath);
  const auto = {};
  if (cfg.autoHeaders !== false) for (const n of e.requiredQuery ?? []) auto[n] = sampleQueryValue(n);
  const qp = { ...auto, ...p.query ?? {} };
  if (Object.keys(qp).length) full += (full.includes("?") ? "&" : "?") + new URLSearchParams(qp).toString();
  const method = p.method ?? e.method;
  const rb = e.requestBody ?? (BODY_METHODS3.includes(method) ? { contentType: "application/json", data: "{}" } : void 0);
  const carries = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  const data = p.body ?? (carries ? rb?.data : void 0);
  const ctype = p.contentType ?? rb?.contentType;
  return { full, method, data, ctype, withBody: carries && data !== void 0 };
}
function cookieRaw(cfg, raw) {
  if (!cfg.sessionCookie) return raw;
  return raw.map(([k, v]) => {
    const m = k.toLowerCase() === "authorization" ? /^Bearer\s+(.*)$/i.exec(v) : null;
    return m ? ["cookie", `${cfg.sessionCookie}=${m[1]}`] : [k, v];
  });
}
function timeoutFor(cfg, e) {
  return cfg.endpointTimeouts?.find((t) => ruleMatches(t.rule, e.method, e.path))?.ms ?? cfg.timeoutMs;
}
async function send(cfg, e, p) {
  const { full, method, data, ctype, withBody } = planRequest(cfg, e, p);
  const tmo = timeoutFor(cfg, e);
  if (p.rawHeaders) {
    const pre = Object.entries(withCsrf(cfg, method, requestHeaders(cfg, e)));
    const raw = cookieRaw(cfg, p.rawHeaders);
    return rawSend(full, method, [...pre, ...raw], withBody ? data : void 0, ctype, tmo);
  }
  try {
    const res = await fetch(full, {
      method,
      headers: { "user-agent": `authprobe/${VERSION}`, ...cfg.runId ? { "x-authprobe-run": cfg.runId } : {}, accept: "application/json", ...requestHeaders(cfg, e), ...withBody ? { "content-type": ctype ?? "application/json" } : {}, ...withCsrf(cfg, method, cookieMode(cfg, p.headers ?? {})) },
      ...withBody ? { body: data } : {},
      redirect: "manual",
      signal: AbortSignal.timeout(tmo)
    });
    const body = (await res.text().catch(() => "")).slice(0, 4096);
    const headers = {};
    res.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    return { status: res.status, url: full, headers, body };
  } catch (err) {
    return { url: full, error: err.message };
  }
}
var CRED_PLACEHOLDERS = [
  ["valid", "VALID_TOKEN"],
  ["lowPrivilege", "LOW_PRIV_TOKEN"],
  ["expired", "EXPIRED_TOKEN"],
  ["otherUser", "OTHER_USER_TOKEN"],
  ["unlistedApp", "UNLISTED_APP_TOKEN"],
  ["wrongAudience", "WRONG_AUDIENCE_TOKEN"],
  ["wrongIssuer", "WRONG_ISSUER_TOKEN"],
  ["idToken", "ID_TOKEN"],
  ["refreshToken", "REFRESH_TOKEN"],
  ["foreignEnv", "OTHER_ENV_TOKEN"],
  ["revoked", "REVOKED_TOKEN"]
];
function placeholdersFor(cr, roles = []) {
  const out = [];
  for (const [k, name] of CRED_PLACEHOLDERS) {
    const v = cr[k];
    if (typeof v === "string" && v.length > 6) out.push([v, name]);
  }
  for (const r of roles) if (r.token.length > 6) out.push([r.token, rolePlaceholder(r.name).slice(1)]);
  return out.sort((a, b) => b[0].length - a[0].length);
}
function shq(s, names) {
  const used = names.filter((n) => s.includes(`${n}`));
  if (!used.length) return `'${s.replace(/'/g, `'\\''`)}'`;
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "") {
      const end = s.indexOf("", i);
      out += "${" + s.slice(i + 1, end) + "}";
      i = end;
      continue;
    }
    out += ch === "$" || ch === "\\" || ch === '"' || ch === "`" ? `\\${ch}` : ch;
  }
  return `"${out}"`;
}
function buildRepro(cfg, e, p, ph, secrets) {
  const { full, method, data, ctype, withBody } = planRequest(cfg, e, p);
  const mark = (v) => {
    let out = v;
    for (const [tok, name] of ph) out = out.split(tok).join(`${name}`);
    return out.replace(/eyJ[\w-]+\.[\w-]*\.[\w-]*/g, `<token built by probe: ${p.label}>`);
  };
  const names = [...new Set(ph.map(([, n]) => n))];
  const sensitive = /key|token|secret|auth|cookie|password|session/i;
  const hdrs = [];
  const add = (k, v) => {
    let val = mark(v);
    if (sensitive.test(k) && !/\u0001/.test(val) && Object.keys(cfg.extraHeaders ?? {}).some((x) => x.toLowerCase() === k.toLowerCase())) val = "<redacted>";
    hdrs.push([k, val]);
  };
  for (const [k, v] of Object.entries(requestHeaders(cfg, e))) add(k, v);
  if (p.rawHeaders) for (const [k, v] of cookieRaw(cfg, p.rawHeaders)) add(k, v);
  else for (const [k, v] of Object.entries(cookieMode(cfg, p.headers ?? {}))) add(k, v);
  if (withBody) add("content-type", ctype ?? "application/json");
  const lines2 = [`curl -i --path-as-is --max-time 15 ${method === "HEAD" ? "-I" : `-X ${method}`}`, `  ${shq(mark(redact(full, secrets)), names)}`];
  for (const [k, v] of hdrs) lines2.push(`  -H ${shq(`${k}: ${v}`, names)}`);
  if (withBody && data !== void 0) {
    const body = data.length > 2e3 ? data.slice(0, 2e3) : data;
    lines2.push(`  --data-raw ${shq(mark(redact(body, secrets)), names)}`);
    if (data.length > 2e3) lines2.push(`  # body truncated: ${data.length} bytes in the probe, first 2000 shown`);
  }
  return lines2.join(" \\\n").replace(/ \\\n  # /, "\n  # ");
}
function chooseContentType(cfg, e) {
  const rb = e.requestBody;
  if (!rb) return;
  const key = `${e.method} ${e.path}`;
  const want = cfg.contentTypes?.[key] ?? cfg.contentTypes?.[e.method] ?? cfg.contentTypes?.["*"] ?? (e.consumes?.length && !e.consumes.some((c) => c.split(";")[0].trim() === rb.contentType) ? e.consumes[0] : void 0);
  if (!want || want === rb.contentType) return;
  const data = convertBody(rb.data, want);
  if (data !== null) e.requestBody = { contentType: want, data };
}
async function run2(cfg) {
  const startedAt = (/* @__PURE__ */ new Date()).toISOString();
  const cr = cfg.credentials;
  const secrets = [cr.valid, cr.lowPrivilege, cr.expired, cr.otherUser, cr.unlistedApp, cr.unregisteredJwt, cr.signingSecret, cr.wrongAudience, cr.wrongIssuer, cr.idToken, cr.refreshToken, cr.foreignEnv, cr.revoked, ...(cfg.roles ?? []).map((r) => r.token)];
  const placeholders = placeholdersFor(cr, cfg.roles);
  const results = [];
  const leakLog = [];
  const inspected = /* @__PURE__ */ new Map();
  const hostOf = (u) => {
    try {
      return new URL(u).hostname;
    } catch {
      return "";
    }
  };
  const ignoreHosts = [hostOf(cfg.baseUrl), ...cfg.knownHosts ?? []].filter(Boolean);
  setKnownHosts(ignoreHosts);
  const inspect = (label, scenarioId, probe, r) => {
    if (r.status === void 0 || r.status < 400 && !(scenarioId.startsWith("GQL") && /"errors"/.test(r.body ?? ""))) return;
    inspected.set(label, (inspected.get(label) ?? 0) + 1);
    for (const h of scanLeaks(r.headers ?? {}, r.body ?? "", { ignoreHosts })) {
      if (leakLog.some((x) => x.endpoint === label && x.category === h.category && x.label === h.label && x.evidence === h.evidence)) continue;
      leakLog.push({ endpoint: label, scenarioId, probe, status: r.status, category: h.category, severity: h.severity, label: h.label, evidence: redact(h.evidence, secrets) });
    }
  };
  const preparation = [];
  const baselines = {};
  const interval = cfg.rateLimitPerSec > 0 ? 1e3 / cfg.rateLimitPerSec : 0;
  const active = SCENARIOS.filter((s) => (!cfg.scenarios || cfg.scenarios.includes(s.meta.id)) && (!s.module || cfg.modules?.includes(s.module)));
  const perEndpoint = active.filter((s) => !s.global && !s.synthetic && !s.publicOnly);
  const publicOnly = active.filter((s) => s.publicOnly);
  const globals = active.filter((s) => s.global && !s.burst);
  const bursts = active.filter((s) => s.global && s.burst);
  const payloadSizeBytes = cfg.payloadSizeBytes ?? 10 * 1024 * 1024;
  let pauseUntil = 0;
  let rateLimited = 0;
  let csrfBlocked = 0;
  const retryAfterMs = (h, attempt) => {
    const v = h?.["retry-after"];
    if (v !== void 0) {
      const ms = /^\d+$/.test(v) ? Number(v) * 1e3 : Date.parse(v) - Date.now();
      if (!Number.isNaN(ms)) return Math.min(3e4, Math.max(0, ms));
    }
    return 1500 * (attempt + 1);
  };
  const throttled = async (fn) => {
    if (pauseUntil > Date.now()) await sleep(pauseUntil - Date.now());
    const r = await fn();
    if (interval) await sleep(interval);
    return r;
  };
  const fallbackCache = /* @__PURE__ */ new Map();
  const baselineBody = /* @__PURE__ */ new Map();
  const norm2 = (b) => (b ?? "").replace(/\s+/g, " ").trim().slice(0, 2e3);
  const fallbackBodies = (e) => {
    const key = e.method;
    if (!fallbackCache.has(key)) {
      fallbackCache.set(key, (async () => {
        const out = [];
        for (const path of [`/authprobe-unknown-${Math.random().toString(36).slice(2, 10)}`, "/"]) {
          const r = await throttled(() => send(cfg, { ...e, path, requestPath: path, requestBody: void 0 }, { label: "fallback page", path, expect: "not-success" }));
          if (r.status !== void 0 && r.status >= 200 && r.status < 300 && norm2(r.body)) out.push(norm2(r.body));
        }
        return out;
      })());
    }
    return fallbackCache.get(key);
  };
  let wwwAuthSeen = false;
  const created = [];
  const sendWait = async (e, p) => {
    let r = await throttled(() => send(cfg, e, p));
    for (let attempt = 0; r.status === 429 && attempt < 2; attempt++) {
      pauseUntil = Date.now() + retryAfterMs(r.headers, attempt);
      r = await throttled(() => send(cfg, e, p));
    }
    if (r.error && /socket hang up|ECONNRESET|other side closed|UND_ERR_SOCKET/i.test(r.error) && !p.networkErrorOk && !p.rawHeaders) {
      await new Promise((res) => setTimeout(res, 200));
      r = await throttled(() => send(cfg, e, p));
    }
    if (r.status === 401 && r.headers && Object.keys(r.headers).some((k) => k.toLowerCase() === "www-authenticate")) wwwAuthSeen = true;
    if ((p.method ?? e.method) === "POST" && r.status !== void 0 && r.status >= 200 && r.status < 300 && created.length < 500) {
      const loc = r.headers?.["location"];
      let id;
      try {
        const j = JSON.parse(r.body ?? "");
        const d = j?.data ?? j;
        const v = d?.id ?? d?.uuid ?? d?._id ?? d?.ID;
        if (typeof v === "string" || typeof v === "number") id = String(v);
      } catch {
      }
      if (loc || id) created.push({ request: `POST ${e.path}`, status: r.status, ...id ? { id } : {}, ...loc ? { location: loc } : {} });
    }
    return r;
  };
  const SESSION_END = /(^|[/_-])(log_?out|sign_?out|log_?off|sign_?off|revoke|invalidate|end_?session|disconnect|deauthori[sz]e)([/_?-]|$)/i;
  const isSessionEnding = (x) => SESSION_END.test(x.path) || (cfg.sessionEnding ?? []).some((r) => ruleMatches(r, x.method, x.path));
  const bearerProbe = (label, token) => ({ label, headers: token ? { authorization: `Bearer ${token}` } : {}, expect: "reject" });
  const issued = /* @__PURE__ */ new Set();
  const withFreshToken = async (e, p) => {
    if (!cfg.refreshToken || !cr.valid || !isSessionEnding(e)) return p;
    issued.add(cr.valid);
    const carried = [...issued].find((t) => JSON.stringify([p.headers, p.rawHeaders, p.body, p.query]).includes(t));
    if (!carried) return p;
    const fresh = await cfg.refreshToken("valid").catch(() => void 0);
    if (!fresh) return p;
    if (!issued.has(fresh)) {
      secrets.push(fresh);
      placeholders.push([fresh, "VALID_TOKEN"]);
    }
    cr.valid = fresh;
    issued.add(fresh);
    const sw = (x) => x.split(carried).join(fresh);
    return {
      ...p,
      ...p.headers ? { headers: Object.fromEntries(Object.entries(p.headers).map(([k, v]) => [k, sw(v)])) } : {},
      ...p.rawHeaders ? { rawHeaders: p.rawHeaders.map(([k, v]) => [k, sw(v)]) } : {},
      ...p.body !== void 0 ? { body: sw(p.body) } : {},
      ...p.query ? { query: Object.fromEntries(Object.entries(p.query).map(([k, v]) => [k, sw(v)])) } : {}
    };
  };
  const execute = async (s, e, label, p0, note = "") => {
    const n = results.length;
    const p = await withFreshToken(e, p0);
    await executeProbe(s, e, label, p, note);
    for (let i = n; i < results.length; i++) if (results[i].status === "FAIL") results[i].repro = buildRepro(cfg, e, p, placeholders, secrets);
  };
  const executeProbe = async (s, e, label, p, note = "") => {
    const r = await sendWait(e, p);
    const evidence = { method: p.method ?? e.method, url: redact(r.url, secrets), status: r.status, note: p.label };
    inspect(label, s.meta.id, p.label, r);
    if (r.status === 403 && !cfg.csrf && !["GET", "HEAD", "OPTIONS"].includes((p.method ?? e.method).toUpperCase()) && /csrf|xsrf|forgery/i.test(r.body ?? "")) csrfBlocked++;
    if (r.status === 429) {
      rateLimited++;
      results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: `HTTP 429 (${p.label}): the rate limiter answered after two waits, so authentication was not evaluated; lower --rate or run this endpoint again later`, evidence });
      return;
    }
    if (p.expect === "reject" && r.status !== void 0 && r.status >= 200 && r.status < 300 && s.meta.id === "AUTH-001") {
      for (const h of scanLeaks(r.headers ?? {}, r.body ?? "", { ignoreHosts, only: ["secret", "connection-string", "pii", "cloud-resource", "db-schema"] })) {
        if (leakLog.some((x) => x.endpoint === label && x.category === h.category && x.label === h.label && x.evidence === h.evidence)) continue;
        leakLog.push({ endpoint: label, scenarioId: s.meta.id, probe: `${p.label} (HTTP ${r.status} body)`, status: r.status, category: h.category, severity: h.severity, label: h.label, evidence: redact(h.evidence, secrets) });
      }
    }
    const sev = s.meta.severity;
    if (r.status === void 0) {
      if (p.networkErrorOk) {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: "PASS", severity: sev, expected: "request refused or connection closed", actual: `connection closed by the server (${p.label}); acceptable${note}`, evidence });
        return;
      }
      results.push({ scenarioId: s.meta.id, endpoint: label, status: "ERROR", expected: EXPECT_TEXT[p.expect], actual: redact(r.error ?? "request failed", secrets), evidence });
      return;
    }
    if (p.path !== void 0 && e.requestPath !== "/" && p.expect === "not-success" && r.status >= 200 && r.status < 300 && norm2(r.body) && (await fallbackBodies(e)).includes(norm2(r.body)) && (baselineBody.has(label) ? baselineBody.get(label) !== norm2(r.body) : norm2(r.body).startsWith("<"))) {
      results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: `HTTP ${r.status} (${p.label}): the answer is the application's fallback page (the same body an unknown path or "/" returns without credentials), not the protected resource`, evidence });
      return;
    }
    if (p.check) {
      const c = p.check({ status: r.status, headers: r.headers ?? {}, body: r.body ?? "" });
      if (c !== null && typeof c === "object") {
        if ("skip" in c) results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: c.skip, evidence });
        else results.push({ scenarioId: s.meta.id, endpoint: label, status: "ERROR", expected: "compliant response", actual: `${c.error} (${p.label})`, evidence });
      } else {
        let c2 = c;
        if (c2 === null && p.after) {
          const read = async (token) => {
            const out = [];
            for (const g of cfg.endpoints) {
              if (g.method !== "GET" || g.path.includes("{") || g.requestPath.includes("{") || RESETS_DATA.test(g.path)) continue;
              const rr = await throttled(() => send(cfg, g, token ? bearerProbe("read-back", token) : { label: "read-back", expect: "not-success" }));
              if (rr.status !== void 0 && rr.status >= 200 && rr.status < 300 && rr.body) out.push(rr.body);
            }
            return out;
          };
          try {
            c2 = await p.after(read);
          } catch {
            c2 = null;
          }
        }
        results.push({
          scenarioId: s.meta.id,
          endpoint: label,
          status: c2 === null ? "PASS" : "FAIL",
          severity: sev,
          expected: "compliant response",
          actual: c2 === null ? `HTTP ${r.status} (${p.label})${note}` : `${c2} (HTTP ${r.status})${note}`,
          evidence
        });
      }
      return;
    }
    if ((p.expect !== "not-success" || p.needsValid) && !cfg.accept400 && VALIDATION_STATUS.has(r.status)) {
      results.push({ scenarioId: s.meta.id, endpoint: label, status: "ERROR", expected: EXPECT_TEXT[p.expect], actual: `HTTP ${r.status} (${p.label}): rejected by request validation before the auth layer; fix the body/parameters (--bodies)`, evidence });
      return;
    }
    const ok = verdict(p.expect, r.status, !!cfg.accept400);
    if (!ok && p.expect !== "not-success" && INCONCLUSIVE_STATUS.has(r.status)) {
      results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: `HTTP ${r.status} (${p.label}): route or resource not found, so authentication was not evaluated`, evidence });
      return;
    }
    results.push({
      scenarioId: s.meta.id,
      endpoint: label,
      status: ok ? "PASS" : "FAIL",
      severity: !ok && r.status >= 200 && r.status < 300 ? p.fixedSeverity ?? "critical" : sev,
      // an auth probe that succeeds is a critical gap, unless the check says its answer is ambiguous
      expected: EXPECT_TEXT[p.expect],
      actual: `HTTP ${r.status} (${p.label})${note}`,
      evidence
    });
  };
  const prepare = async (e, label, token = cr.valid) => {
    chooseContentType(cfg, e);
    if (!token) return { note: "" };
    const base = () => bearerProbe("baseline", token);
    let b = await sendWait(e, base());
    const carries = BODY_METHODS3.includes(e.method);
    if (b.status === 415 && cfg.retryOn415 !== false && carries) {
      const body = e.requestBody ?? { contentType: "application/json", data: "{}" };
      const json2 = body.contentType.includes("json") ? body.data : "{}";
      for (const ct of [...e.consumes ?? [], ...FALLBACK_TYPES]) {
        if (ct === body.contentType) continue;
        const data = convertBody(json2, ct);
        if (data === null) continue;
        const prev = e.requestBody;
        e.requestBody = { contentType: ct, data };
        const t = await sendWait(e, base());
        if (t.status !== 415) {
          b = t;
          preparation.push({ endpoint: label, note: `HTTP 415 for ${body.contentType}; switched to ${ct}` });
          break;
        }
        e.requestBody = prev;
      }
    }
    if (cfg.autoCorrectBodies !== false) {
      for (let attempt = 0; attempt < 4 && b.status !== void 0 && VALIDATION_STATUS.has(b.status); attempt++) {
        const text = b.body ?? "";
        const hdrs = headerHints(text).filter((h) => !(e.requiredHeaders ?? []).map((x) => x.toLowerCase()).includes(h.toLowerCase()));
        let patched = false;
        const notes = [];
        if (hdrs.length) {
          e.requiredHeaders = [...e.requiredHeaders ?? [], ...hdrs];
          patched = true;
          notes.push(`header ${hdrs.join(", ")}`);
        }
        if (carries) {
          const rb = e.requestBody ?? { contentType: "application/json", data: "{}" };
          if (rb.contentType.includes("json")) {
            let cur = {};
            try {
              cur = JSON.parse(rb.data);
            } catch {
            }
            const errs = parseValidationErrors(text);
            const out = patchBody(cur, errs);
            if (out.changed.length) {
              e.requestBody = { contentType: rb.contentType, data: JSON.stringify(out.body) };
              e.bodyFrom = `${e.bodyFrom ?? "default"} + auto-corrected`;
              patched = true;
              notes.push(`field ${out.changed.join(", ")}`);
            }
          }
        }
        if (!patched) break;
        preparation.push({ endpoint: label, note: `HTTP ${b.status} ${attempt === 0 ? "" : "(again) "}corrected: ${notes.join("; ")}` });
        b = await sendWait(e, base());
      }
    }
    inspect(label, "baseline", "valid token (request preparation)", b);
    const ok = b.status !== void 0 && b.status >= 200 && b.status < 300;
    if (b.status !== void 0 && b.status >= 200 && b.status < 300) baselineBody.set(label, norm2(b.body));
    return { status: b.status, note: b.status === void 0 ? `baseline request failed (${redact(b.error ?? "no response", secrets)})` : ok ? "" : `baseline with valid token returned HTTP ${b.status}, not 2xx` };
  };
  const ctxFor = async (e) => {
    const base = { resignOk: false, resignNote: "", includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie };
    if (!cr.signingSecret || !cr.valid) return base;
    if (!isJwt(cr.valid)) return { ...base, resignNote: "the supplied valid token is not a JWT, so it cannot be re-signed" };
    const t = resignWith(cr.valid, cr.signingSecret, "control");
    if (!t) return base;
    const r = await throttled(() => send(cfg, e, bearerProbe("re-signed control", t)));
    const ok = r.status !== void 0 && r.status >= 200 && r.status < 300;
    return { ...base, resignOk: ok, resignNote: ok ? "" : `a token re-signed with the supplied secret was not accepted (HTTP ${r.status ?? "no response"}); the server probably verifies with a different or asymmetric key, so claim-level checks would only re-test the signature. Supply IdP-issued tokens instead` };
  };
  const testedLabels = [];
  const reachable = cfg.endpoints.filter((e) => !e.public && (SAFE_METHODS.has(e.method) || cfg.includeMutating));
  const rep = reachable.find((e) => e.method === "GET") ?? reachable[0] ?? cfg.endpoints.find((e) => e.method === "GET") ?? cfg.endpoints[0];
  if (rep && globals.length) {
    const label = `${rep.method} ${rep.path}`;
    for (const s of globals) {
      const built = s.build(rep, cr, { resignOk: false, resignNote: "", includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie });
      if (typeof built === "string") {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: built });
        continue;
      }
      for (const p of built) await execute(s, rep, label, p, " [host-wide check]");
    }
  }
  if (rep && bursts.length) {
    const label = `${rep.method} ${rep.path}`;
    for (const s of bursts) {
      const built = s.build(rep, cr, { resignOk: false, resignNote: "", includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie });
      if (typeof built === "string") {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: built });
        continue;
      }
      const probe = built[0];
      if (!probe) continue;
      const n = Math.max(10, cfg.burstSize ?? 40);
      const statuses = /* @__PURE__ */ new Map();
      let limited = 0;
      let dropped = 0;
      let firstLimited = 0;
      for (let i = 0; i < n; i += 10) {
        const batch = await Promise.all(Array.from({ length: Math.min(10, n - i) }, () => send(cfg, rep, probe)));
        batch.forEach((r, k) => {
          inspect(label, s.meta.id, probe.label, r);
          const key = r.status === void 0 ? "no response" : String(r.status);
          statuses.set(key, (statuses.get(key) ?? 0) + 1);
          if (r.status === 429 || r.status === 503) {
            limited++;
            if (!firstLimited) firstLimited = i + k + 1;
          }
          if (r.status === void 0) dropped++;
        });
      }
      const dist = [...statuses.entries()].map(([k, v]) => `${k}x${v}`).join(", ");
      const evidence = { method: probe.method ?? rep.method, url: redact(cfg.baseUrl + rep.requestPath, secrets), note: probe.label };
      if (limited || dropped > n / 2) results.push({ scenarioId: s.meta.id, endpoint: label, status: "PASS", severity: s.meta.severity, expected: "throttling after repeated failed authentication", actual: `throttled (${limited ? `HTTP 429/503 from request ${firstLimited}` : "connections dropped"}; ${dist}) [host-wide check]`, evidence });
      else results.push({ scenarioId: s.meta.id, endpoint: label, status: "FAIL", severity: s.meta.severity, expected: "throttling after repeated failed authentication", actual: `${n} rapid requests with bad credentials were all answered (${dist}); no rate limiting or lockout observed [host-wide check]`, evidence });
    }
  }
  const RESETS_DATA = { test: (path) => /(^|\/)(create_?db|reseed|seed|populate|wipe|truncate|drop_?db|init_?db|reset(_?db|_?data|_?database)?|factory_?reset)(\/|$|\?)/i.test(path) && !/password|credential|token|otp|passcode|\bpin\b|mfa|email|session/i.test(path) };
  const runWeight = (x) => RESETS_DATA.test(x.path) ? 3 : isSessionEnding(x) ? 2 : x.method === "DELETE" ? 1 : 0;
  const ordered = [...cfg.endpoints].sort((a, b) => runWeight(a) - runWeight(b));
  const resetLabels = ordered.filter((x) => RESETS_DATA.test(x.path)).map((x) => `${x.method} ${x.path}`);
  const endingLabels = ordered.filter((x) => isSessionEnding(x)).map((x) => `${x.method} ${x.path}`);
  if (endingLabels.length) preparation.push({ endpoint: endingLabels.join(", "), note: `ends or switches the session; tested after the other routes${cfg.refreshToken ? ", with a fresh token for every request" : " (no --token-cmd or role tokenCmd to get fresh tokens, so checks after the first request on these routes can see a spent token; run them separately with fresh tokens)"}` });
  if (resetLabels.length) preparation.push({ endpoint: resetLabels.join(", "), note: "looks like a data reset endpoint; tested last so it cannot wipe the data other checks use" });
  for (const e of ordered) {
    const label = `${e.method} ${e.path}`;
    const skipAll = (reason) => {
      for (const s of perEndpoint) if (!s.appliesTo || s.appliesTo(e)) results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: reason });
    };
    if (e.public) {
      skipAll("endpoint is declared public");
      if (SAFE_METHODS.has(e.method) || cfg.includeMutating) {
        for (const s of publicOnly) {
          const built = s.build(e, cr, { resignOk: false, resignNote: "", includeMutating: cfg.includeMutating, payloadSizeBytes, baseUrl: cfg.baseUrl, sessionCookie: cfg.sessionCookie });
          if (typeof built === "string") {
            results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: built });
            continue;
          }
          for (const p of built) await execute(s, e, label, p);
        }
      }
      continue;
    }
    const gqlReadOnly = !SAFE_METHODS.has(e.method) && !cfg.includeMutating && !!cfg.modules?.includes("graphql") && isGraphqlEndpoint(e);
    if (!SAFE_METHODS.has(e.method) && !cfg.includeMutating && !gqlReadOnly) {
      skipAll("mutating method skipped (use --include-mutating)");
      continue;
    }
    if (e.relativeTo) {
      const pre = await sendWait(e, bearerProbe("existence", cr.valid));
      if (pre.status !== void 0 && INCONCLUSIVE_STATUS.has(pre.status)) {
        skipAll(`not served at this path (HTTP ${pre.status}); covered by documented path ${e.relativeTo}`);
        continue;
      }
    }
    testedLabels.push(label);
    const prep = gqlReadOnly ? { status: void 0, note: "" } : await prepare(e, label);
    const baselineStatus = prep.status;
    const baselineNote = prep.note;
    if (baselineStatus !== void 0) baselines[label] = baselineStatus;
    const baselineOk = !cr.valid || baselineNote === "";
    const ctx = await ctxFor(e);
    const isOpen = () => results.some((r) => r.endpoint === label && r.scenarioId === "AUTH-001" && r.status === "FAIL");
    for (const s of perEndpoint) {
      if (s.appliesTo && !s.appliesTo(e)) continue;
      if (gqlReadOnly && s.module !== "graphql") continue;
      if (!KEEP_WHEN_OPEN.has(s.meta.id) && s.module !== "graphql" && isOpen()) {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: "endpoint already answers without any credentials (AUTH-001); other credential probes would add nothing" });
        continue;
      }
      const built = s.build(e, cr, ctx);
      if (typeof built === "string") {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: built });
        continue;
      }
      if (NEEDS_BASELINE.has(s.meta.id) && cr.valid && !baselineOk) {
        if (baselineStatus !== void 0 && VALIDATION_STATUS.has(baselineStatus)) {
          results.push({ scenarioId: s.meta.id, endpoint: label, status: "ERROR", expected: "HTTP 2xx with a valid token", actual: `${baselineNote}: the request body or parameters are invalid, so authorization cannot be evaluated; supply a valid body with --bodies` });
          continue;
        }
        results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: `${baselineNote}; result would be unreliable (use a real resource id, e.g. via --owned-resources)` });
        continue;
      }
      if (built.length === 0) {
        results.push({ scenarioId: s.meta.id, endpoint: label, status: "SKIP", expected: "-", actual: "no applicable probe for this endpoint" });
        continue;
      }
      for (const p of built) await execute(s, e, label, p);
    }
  }
  let lifecycleMetas = [];
  {
    const lc = await runLifecycle({ cfg, endpoints: ordered, wanted: (id) => !cfg.scenarios || cfg.scenarios.includes(id) });
    results.push(...lc.results);
    lifecycleMetas = lc.metas;
    if (cfg.flows?.length && (!cfg.scenarios || cfg.scenarios.includes("FLOW-001"))) {
      const fl = await runFlows(cfg, cfg.flows, cfg.lifecycle?.secrets ?? []);
      results.push(...fl.results);
      lifecycleMetas = [...lifecycleMetas, ...fl.metas];
    }
  }
  let roleMatrix;
  if (cfg.roles?.length && (!cfg.scenarios || cfg.scenarios.includes(ROLE_META.id))) {
    const roles = cfg.roles;
    const skipped = { public: 0, mutating: 0, relative: 0, reset: 0, resetRoutes: [] };
    const rows = [];
    const missingShape = /* @__PURE__ */ new Map();
    const sum = { escalations: 0, blocked: 0, unclear: 0, matches: 0 };
    const stats = new Map(roles.map((r) => [r.name, { probes: 0, allow: 0, unauthorized: 0, refused: 0, hasAllow: false, lateUnauthorized: 0, example: "" }]));
    const staleWarnings = [];
    {
      const age = Date.now() - Date.parse(startedAt);
      const limit = cfg.staleTokenMs ?? 20 * 6e4;
      for (const role of roles) {
        const t = cfg.refreshToken ? await cfg.refreshToken(role.name).catch(() => void 0) : void 0;
        if (t && t !== role.token) role.token = t;
        if (role.token.length > 6 && !placeholders.some(([x]) => x === role.token)) {
          secrets.push(role.token);
          placeholders.push([role.token, rolePlaceholder(role.name).slice(1)]);
        }
        if (!t && age >= limit) staleWarnings.push(`role "${role.name}": its token was read when the run started, ${Math.round(age / 6e4)} minute(s) before the role matrix ran. If the application ends idle sessions sooner, this role's refusals are not real; give the role a tokenCmd so authprobe fetches a fresh token right before the matrix.`);
      }
    }
    const weight = (x) => RESETS_DATA.test(x.path) ? 4 : isSessionEnding(x) ? 3 : SAFE_METHODS.has(x.method) ? 0 : x.method === "DELETE" ? 2 : 1;
    const roleOrder = [...ordered].sort((a, b) => weight(a) - weight(b));
    for (const e of roleOrder) {
      const label = `${e.method} ${e.path}`;
      if (e.public) {
        skipped.public++;
        continue;
      }
      if (e.relativeTo) {
        skipped.relative++;
        continue;
      }
      if (RESETS_DATA.test(e.path) && !cfg.includeReset) {
        skipped.reset++;
        skipped.resetRoutes.push(`${e.method} ${e.path}`);
        continue;
      }
      if (!SAFE_METHODS.has(e.method) && !cfg.includeMutating) {
        skipped.mutating++;
        continue;
      }
      if (!cr.valid) {
        const first = roles.find((r) => expectedAccess(r, e.method, e.path) === "allow");
        await prepare(e, label, first?.token);
      }
      const cells = {};
      for (const role of roles) {
        if (cfg.refreshToken && isSessionEnding(e)) {
          const t = await cfg.refreshToken(role.name).catch(() => void 0);
          if (t && t !== role.token) {
            secrets.push(t);
            placeholders.push([t, rolePlaceholder(role.name).slice(1)]);
            role.token = t;
          }
        }
        const probe = bearerProbe(`role ${role.name}`, role.token);
        const own = roleRequest(role, e.method, e.path, e.requestPath);
        if (own) {
          if (own.path) probe.path = own.path;
          if (own.query) probe.query = { ...probe.query ?? {}, ...own.query };
          if (own.body !== void 0) probe.body = own.body;
        }
        const r = await sendWait(e, probe);
        inspect(label, ROLE_META.id, probe.label, r);
        const expected = expectedAccess(role, e.method, e.path);
        const hdrOf = (h, n) => {
          const k = h && Object.keys(h).find((x) => x.toLowerCase() === n);
          return k ? h[k] : void 0;
        };
        const appLevel401 = r.status === 401 && wwwAuthSeen && !hdrOf(r.headers, "www-authenticate");
        let observed = appLevel401 ? "unclear" : observedAccess(r.status, { ...cfg.roleRules ?? {}, location: hdrOf(r.headers, "location") });
        const endedSession = isSessionEnding(e) && isSignInRedirect(r.status, hdrOf(r.headers, "location"));
        if (endedSession) observed = expected === "allow" ? "allow" : "unclear";
        if (observed === "unclear" && r.status !== void 0 && cfg.roleRules?.denyStatus?.includes(r.status)) {
          const norm3 = (b) => (b ?? "").toLowerCase().replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/g, "#").replace(/\s+/g, " ").trim();
          const key = `${e.method} ${e.path}`;
          if (!missingShape.has(key)) {
            const segs = e.requestPath.split("?")[0].split("/");
            let at = -1;
            for (let k = segs.length - 1; k > 0; k--) if (/^\d+$|^[0-9a-f]{8}-|^[0-9a-f]{16,}$|[0-9]/.test(segs[k])) {
              at = k;
              break;
            }
            const mp = { ...bearerProbe(`role ${role.name} (made-up id)`, role.token), path: at > 0 ? segs.map((s, k) => k === at ? "00000000-0000-4000-8000-00000000dead" : s).join("/") : `/authprobe-missing-${Date.now().toString(36)}` };
            const m = await sendWait(e, mp);
            missingShape.set(key, m.status === r.status ? norm3(m.body) : void 0);
          }
          const ms = missingShape.get(key);
          if (ms !== void 0 && ms === norm3(r.body)) observed = "deny";
        }
        cells[role.name] = { expected, observed, ...r.status !== void 0 ? { status: r.status } : {} };
        const st = stats.get(role.name);
        st.probes++;
        if (observed === "allow") st.allow++;
        if (r.status === 401 && !appLevel401 || !endedSession && isSignInRedirect(r.status, hdrOf(r.headers, "location"))) st.refused++;
        if (r.status === 401 && !appLevel401) {
          st.unauthorized++;
          if (st.allow > 0 && expected === "allow") {
            st.lateUnauthorized++;
            st.example ||= label;
          }
        }
        if (expected === "allow") st.hasAllow = true;
        if (observed === "unclear") sum.unclear++;
        else if (observed === expected) sum.matches++;
        else if (expected === "deny") sum.escalations++;
        else sum.blocked++;
      }
      const anonymous = results.find((x) => x.endpoint === label && x.scenarioId === "AUTH-001")?.evidence?.status;
      rows.push({ endpoint: label, cells, ...anonymous !== void 0 ? { anonymous } : {} });
      if (baselines[label] === void 0) {
        const seen = Object.values(cells).map((c) => c.status).filter((x) => x !== void 0);
        const st = seen.find((x) => !INCONCLUSIVE_STATUS.has(x)) ?? seen[0];
        if (st !== void 0) baselines[label] = st;
      }
      const names = Object.keys(cells);
      const up = names.filter((n) => cells[n].expected === "deny" && cells[n].observed === "allow");
      const drift = names.filter((n) => cells[n].expected === "allow" && cells[n].observed === "deny");
      const clear = names.filter((n) => cells[n].observed !== "unclear");
      const url = redact(cfg.baseUrl.replace(/\/$/, "") + e.requestPath, secrets);
      if (up.length) {
        const first = roles.find((r) => r.name === up[0]);
        results.push({
          scenarioId: ROLE_META.id,
          endpoint: label,
          status: "FAIL",
          severity: "high",
          expected: "roles the policy denies are refused (HTTP 401 or 403)",
          actual: `${up.map((n) => `${n} got HTTP ${cells[n].status}`).join(", ")} although the policy denies ${up.length === 1 ? "this role" : "these roles"}`,
          evidence: { method: e.method, url, status: cells[up[0]].status, note: `role ${up[0]}` },
          repro: buildRepro(cfg, e, (() => {
            const pr = bearerProbe(`role ${first.name}`, first.token);
            const o = roleRequest(first, e.method, e.path, e.requestPath);
            if (o?.path) pr.path = o.path;
            if (o?.query) pr.query = o.query;
            if (o?.body !== void 0) pr.body = o.body;
            return pr;
          })(), placeholders, secrets)
        });
      } else if (!clear.length) {
        results.push({ scenarioId: ROLE_META.id, endpoint: label, status: "SKIP", expected: "-", actual: `no role gave a conclusive answer (${names.map((n) => `${n}: ${cells[n].status ?? "no response"}`).join(", ")}); the request probably needs a valid body or an existing resource id` });
      } else {
        const ok = names.filter((n) => cells[n].observed === cells[n].expected);
        results.push({
          scenarioId: ROLE_META.id,
          endpoint: label,
          status: "PASS",
          severity: "high",
          expected: "every role gets the access its policy declares",
          actual: `${ok.length} of ${names.length} role(s) behaved as declared${drift.length ? `; policy drift: ${drift.join(", ")} refused although allowed (an object-level rule or an unsuitable sample id can cause this)` : ""}${names.length - clear.length ? `; ${names.length - clear.length} unclear${!SAFE_METHODS.has(e.method) && names.some((n) => cells[n].status === 409 || cells[n].status !== void 0 && cells[n].status >= 500) ? " (a 409 or 5xx on a write after another role already wrote usually means the shared sample body collided with a unique field such as a title or email; confirm that route by hand)" : ""}` : ""}`,
          evidence: { method: e.method, url, note: "role matrix" }
        });
      }
    }
    const warnings = [...staleWarnings];
    for (const [name, st] of stats) {
      if (st.probes >= 3 && st.unauthorized === st.probes) warnings.push(`role "${name}": every request was answered 401; its token looks invalid or expired`);
      else if (st.probes >= 3 && st.refused === st.probes) warnings.push(`role "${name}": every request was refused (HTTP 401 or a redirect to the sign-in page); its token or session looks invalid or expired, so this role's column says nothing about the policy`);
      else if (st.lateUnauthorized > 0) warnings.push(`role "${name}": ${st.lateUnauthorized} request(s) were answered 401 where its policy allows access, after its token had already worked (first: ${st.example}). An earlier probe may have invalidated the token (for example by deleting the account), or this application answers 401 for denials. Treat the later answers for this role with care.`);
      else if (st.probes >= 3 && st.hasAllow && st.allow === 0) warnings.push(`role "${name}" never received a 2xx; check its token, or the sample ids and request bodies, before trusting its column`);
    }
    {
      const unclearStatus = /* @__PURE__ */ new Map();
      for (const row of rows) for (const cell of Object.values(row.cells)) if (cell.observed === "unclear" && cell.status !== void 0) unclearStatus.set(cell.status, (unclearStatus.get(cell.status) ?? 0) + 1);
      const n404 = unclearStatus.get(404) ?? 0;
      const n3 = [...unclearStatus].filter(([k]) => k >= 300 && k < 400).reduce((a, [, v]) => a + v, 0);
      if (n404 >= 5 && !cfg.roleRules?.denyStatus?.includes(404)) warnings.push(`${n404} cell(s) are "unclear" because the route answered 404. If this app hides objects behind 404, re-run with --deny-status 404 (a 404 then counts as a refusal when it looks like the answer for a made-up id).`);
      if (n3 >= 5 && !cfg.roleRules?.allowRedirects) warnings.push(`${n3} cell(s) are "unclear" because the route answered with a redirect. If these are redirects after a successful form post, re-run with --allow-redirects.`);
    }
    roleMatrix = { roles: roles.map((r) => r.name), rows, skipped, summary: sum, warnings };
  }
  {
    const open = /* @__PURE__ */ new Set([...cfg.endpoints.filter((x) => x.public).map((x) => `${x.method} ${x.path}`), ...results.filter((r) => r.scenarioId === "AUTH-001" && r.status === "FAIL").map((r) => r.endpoint)]);
    for (const r of results) {
      if (r.status !== "FAIL" || !["AUTH-009", "METH-001", "VERB-001"].includes(r.scenarioId) || !r.evidence?.method) continue;
      const path = r.endpoint.slice(r.endpoint.indexOf(" ") + 1);
      const m = r.evidence.method.toUpperCase();
      if (open.has(`${m === "HEAD" ? "GET" : m} ${path}`) && `${m === "HEAD" ? "GET" : m} ${path}` !== r.endpoint) {
        r.status = "SKIP";
        r.severity = void 0;
        r.expected = "-";
        r.actual = `${m} ${path} is itself reachable without credentials (reported on that endpoint), so this is not a bypass of ${r.endpoint}`;
      }
    }
  }
  if (active.some((s) => s.meta.id === "LEAK-002")) {
    const meta2 = active.find((s) => s.meta.id === "LEAK-002").meta;
    for (const label of testedLabels) {
      const hits = leakLog.filter((x) => x.endpoint === label);
      const n = inspected.get(label) ?? 0;
      if (hits.length) {
        const sev = maxLeakSeverity(hits);
        const first = hits[0];
        results.push({ scenarioId: meta2.id, endpoint: label, status: "FAIL", severity: sev, expected: "error responses reveal no internal details", actual: `${hits.length} sensitive detail(s) across ${n} error response(s): ${describeLeaks(hits.map((h) => ({ category: h.category, severity: h.severity, label: h.label, evidence: h.evidence })))}`, evidence: { method: label.split(" ")[0], url: cfg.baseUrl, status: first.status, note: `first seen on: ${first.probe} (${first.scenarioId})` } });
      } else if (n === 0) results.push({ scenarioId: meta2.id, endpoint: label, status: "SKIP", expected: "-", actual: "no error responses were received to inspect" });
      else results.push({ scenarioId: meta2.id, endpoint: label, status: "PASS", severity: meta2.severity, expected: "error responses reveal no internal details", actual: `${n} error response(s) inspected, nothing sensitive found` });
    }
  }
  let guardCheck;
  if (ordered.some((e) => e.guard) || ordered.some((e) => e.sources?.includes("code"))) {
    const gc = { guarded: 0, anonymous: 0, unknown: 0, contradictions: [], corroborated: [], refusedDespiteAnonymous: [] };
    for (const e of ordered) {
      if (!e.sources?.includes("code") || e.public) continue;
      const r = results.find((x) => x.endpoint === `${e.method} ${e.path}` && x.scenarioId === "AUTH-001");
      const status = r?.evidence?.status;
      if (status === void 0) continue;
      const where = e.guard ? `${e.guard.file}:${e.guard.line}` : e.location ? `${e.location.file}:${e.location.line}` : "";
      const open = status >= 200 && status < 300;
      if (e.guard?.state === "guarded") {
        gc.guarded++;
        if (open) {
          gc.contradictions.push({ endpoint: `${e.method} ${e.path}`, evidence: e.guard.evidence, where, status });
          if (r && r.status === "FAIL") r.actual += ` Code check: ${e.guard.evidence} at ${where} declares a guard on this route, so the guard is declared but not applied at runtime.`;
        }
      } else if (e.guard?.state === "anonymous") {
        gc.anonymous++;
        if (status === 401 || status === 403) gc.refusedDespiteAnonymous.push({ endpoint: `${e.method} ${e.path}`, evidence: e.guard.evidence, where, status });
      } else {
        gc.unknown++;
        if (open) {
          gc.corroborated.push({ endpoint: `${e.method} ${e.path}`, where, status });
          if (r && r.status === "FAIL") r.actual += ` Code check: no guard or middleware was found around the route declaration at ${where}, which agrees with this result.`;
        }
      }
    }
    guardCheck = gc;
  }
  for (const r of results) {
    if (r.scenarioId !== "RESP-001" || r.status !== "FAIL" || r.evidence?.note !== "no credentials" || !/401 without a WWW-Authenticate/.test(r.actual)) continue;
    if (!results.some((x) => x.endpoint === r.endpoint && x.scenarioId === "AUTH-013" && x.status === "FAIL" && /401 without WWW-Authenticate/.test(x.actual))) continue;
    r.status = "SKIP";
    delete r.severity;
    delete r.repro;
    r.expected = "-";
    r.actual = "the missing WWW-Authenticate challenge on a request without credentials is already reported by AUTH-013 for this endpoint";
  }
  const count = (st) => results.filter((x) => x.status === st).length;
  return {
    tool: { name: "authprobe", version: VERSION },
    ...cfg.runId ? { runId: cfg.runId } : {},
    ...created.length ? { created } : {},
    startedAt,
    finishedAt: (/* @__PURE__ */ new Date()).toISOString(),
    target: cfg.baseUrl,
    summary: { total: results.length, pass: count("PASS"), fail: count("FAIL"), skip: count("SKIP"), error: count("ERROR") },
    scenarios: [...active.map((s) => s.meta), ...roleMatrix ? [ROLE_META] : [], ...lifecycleMetas],
    results,
    ...roleMatrix ? { roleMatrix } : {},
    ...rateLimited ? { rateLimited } : {},
    ...csrfBlocked ? { csrfBlocked } : {},
    ...guardCheck ? { guardCheck } : {},
    ...preparation.length ? { preparation } : {},
    ...Object.keys(baselines).length ? { baselines } : {},
    ...leakLog.length ? { leaks: leakLog.slice(0, 1e3) } : {}
  };
}

// src/report/formats.ts
var esc2 = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function localTime(d) {
  try {
    return new Intl.DateTimeFormat(void 0, { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short" }).format(d);
  } catch {
    return d.toISOString();
  }
}
var toJson = (r) => JSON.stringify(r, null, 2);
function toSarif(r) {
  const levelOf = (m) => m.severity === "critical" || m.severity === "high" ? "error" : "warning";
  const meta2 = new Map(r.scenarios.map((s) => [s.id, s]));
  const sarif = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: {
        driver: {
          name: r.tool.name,
          version: r.tool.version,
          informationUri: "https://github.com/jitendrarout/authprobe",
          rules: r.scenarios.map((s) => ({
            id: s.id,
            name: s.title,
            shortDescription: { text: s.title },
            fullDescription: { text: s.description },
            helpUri: s.references[0],
            defaultConfiguration: { level: levelOf(s) },
            properties: { tags: ["security", ...s.cwe, ...s.owasp], "security-severity": { critical: "9.5", high: "8.0", medium: "5.5", low: "3.0" }[s.severity] }
          }))
        }
      },
      results: r.results.filter((x) => x.status === "FAIL").map((x) => ({
        ruleId: x.scenarioId,
        level: levelOf(meta2.get(x.scenarioId)),
        message: { text: `${x.endpoint}: expected ${x.expected}, got ${x.actual}` },
        locations: [{
          ...x.location ? { physicalLocation: { artifactLocation: { uri: x.location.file, uriBaseId: "%SRCROOT%" }, region: { startLine: Math.max(1, x.location.line) } } } : {},
          logicalLocations: [{ name: x.endpoint, kind: "function" }]
        }],
        partialFingerprints: { "authprobe/v1": `${x.scenarioId}|${x.endpoint}|${x.evidence?.note ?? ""}` }
      }))
    }]
  };
  return JSON.stringify(sarif, null, 2);
}
function toJunit(r) {
  const cases = r.results.map((x) => {
    const name = `${x.scenarioId} ${x.endpoint}${x.evidence?.note ? " [" + x.evidence.note + "]" : ""}`;
    let body = "";
    if (x.status === "FAIL") body = `<failure message="${esc2(x.actual)}">${esc2(`expected ${x.expected}`)}</failure>`;
    else if (x.status === "ERROR") body = `<error message="${esc2(x.actual)}"/>`;
    else if (x.status === "SKIP") body = `<skipped message="${esc2(x.actual)}"/>`;
    return `    <testcase classname="${esc2(x.scenarioId)}" name="${esc2(name)}">${body}</testcase>`;
  });
  const s = r.summary;
  return `<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="authprobe" tests="${s.total}" failures="${s.fail}" errors="${s.error}" skipped="${s.skip}" timestamp="${r.startedAt}">
${cases.join("\n")}
  </testsuite>
</testsuites>
`;
}
function inventoryHtml(r) {
  const i = r.coverage?.inventory;
  if (!i) return "";
  const st = (a) => a.join(", ");
  const rows = (a, withAnon) => a.map((x) => `<tr><td><code>${esc2(x.endpoint)}</code></td><td>${esc2(x.sources.join(", "))}</td><td>${st(x.statuses)}</td>${withAnon ? `<td>${x.unauthenticatedStatus ?? "n/a"}</td>` : ""}<td>${x.file ? esc2(x.file) + ":" + x.line : ""}${x.note ? `<br><span class="note">${esc2(x.note)}</span>` : ""}</td></tr>`).join("");
  const table = (title, why, a, withAnon) => a.length ? `<h3>${title} (${a.length})</h3><p>${why}</p><table><thead><tr><th>Endpoint</th><th>Found in</th><th>HTTP status seen</th>${withAnon ? "<th>Without credentials</th>" : ""}<th>Where</th></tr></thead><tbody>${rows(a, withAnon)}</tbody></table>` : `<h3>${title} (0)</h3><p class="note">None found.</p>`;
  return `<h2>Endpoint inventory: live service against spec and code</h2>
<div class="card">
<p>Every endpoint that received a request was compared with what the spec and the code say. <b>${i.checked}</b> endpoints were probed; <b>${i.notChecked}</b> received no request (mutating methods skipped, or declared public). A 404, 405 or 410 means the route is not served.</p>
${table("Served but undocumented", "Defined in code, absent from every spec, and the running service answers them: shadow endpoints. Document them, put them under review, or remove them. The last column shows what an unauthenticated request got.", i.servedUndocumented, true)}
${table("Documented but not served", "Listed in a spec or Postman collection, but the running service answered 404, 405 or 410 to every probe: stale documentation, or a route that is not mounted. Clean up the spec or restore the route.", i.documentedNotServed, false)}
${table("In code but not served", "Found in source, but the running service does not answer them: dead code, a route that is never mounted, or a false candidate from heuristic discovery. Candidates for removal.", i.codeNotServed, false)}
</div>`;
}
function coverageHtml(r) {
  const c = r.coverage;
  if (!c) return "";
  const li = (a) => a.map((x) => `<li>${esc2(x)}</li>`).join("");
  return `<h2>Endpoint coverage</h2>
<div class="card">
<p><b>${c.discovered}</b> endpoints discovered (${c.bySource.both} in spec and code, ${c.bySource.specOnly} spec only, ${c.bySource.codeOnly} code only) from ${c.specs.length} spec file(s) and ${c.filesScanned} source files. <b>${c.tested}</b> received requests${c.authReached !== void 0 || c.authNotReached ? `: <b>${c.authReached ?? 0}</b> reached the authentication layer (a 401, 403 or 2xx answer) and <b>${c.authNotReached?.length ?? 0}</b> only got answers that say nothing about it (400/422, 404, 5xx or 429)` : ""}; ${c.skipped.mutating} mutating and ${c.skipped.public} public skipped; ${c.skipped.other} not testable with the supplied inputs.</p>
${c.authNotReached?.length ? `<p><b>Authentication not evaluated</b> (fix the request body or parameters, or supply a real id, then run again):</p><table><thead><tr><th>Endpoint</th><th>Statuses seen</th></tr></thead><tbody>${c.authNotReached.map((u) => `<tr><td><code>${esc2(u.endpoint)}</code></td><td>${esc2(u.statuses.join(", ") || "none")}</td></tr>`).join("")}</tbody></table>` : ""}
${r.guardCheck && (r.guardCheck.contradictions.length || r.guardCheck.corroborated.length || r.guardCheck.refusedDespiteAnonymous.length) ? `<h3>Source versus service</h3><p>Of the routes found in code, <b>${r.guardCheck.guarded}</b> show a guard near their declaration, <b>${r.guardCheck.anonymous}</b> are marked anonymous and <b>${r.guardCheck.unknown}</b> show nothing (a regular-expression hint, not an analysis).</p>${r.guardCheck.contradictions.length ? `<p><b>Guard declared but not applied</b> (answered 2xx without credentials):</p><table><thead><tr><th>Endpoint</th><th>Guard in code</th><th>Status</th></tr></thead><tbody>${r.guardCheck.contradictions.map((x) => `<tr><td><code>${esc2(x.endpoint)}</code></td><td><code>${esc2(x.evidence)}</code> at ${esc2(x.where)}</td><td>${x.status}</td></tr>`).join("")}</tbody></table>` : ""}${r.guardCheck.corroborated.length ? `<p><b>No guard found in code, and open</b> (the source and the service agree):</p><table><thead><tr><th>Endpoint</th><th>Declared at</th><th>Status</th></tr></thead><tbody>${r.guardCheck.corroborated.map((x) => `<tr><td><code>${esc2(x.endpoint)}</code></td><td>${esc2(x.where)}</td><td>${x.status}</td></tr>`).join("")}</tbody></table>` : ""}${r.guardCheck.refusedDespiteAnonymous.length ? `<p><b>Marked anonymous in code, but refused</b> (the marker may be out of date):</p><table><thead><tr><th>Endpoint</th><th>Marker</th><th>Status</th></tr></thead><tbody>${r.guardCheck.refusedDespiteAnonymous.map((x) => `<tr><td><code>${esc2(x.endpoint)}</code></td><td><code>${esc2(x.evidence)}</code> at ${esc2(x.where)}</td><td>${x.status}</td></tr>`).join("")}</tbody></table>` : ""}` : ""}
${c.undocumented.length ? `<p><b>Undocumented endpoints</b> (defined in code, absent from every spec):</p><table><thead><tr><th>Endpoint</th><th>Defined at</th></tr></thead><tbody>${c.undocumented.map((u) => `<tr><td><code>${esc2(u.endpoint)}</code></td><td>${u.file ? `${esc2(u.file)}:${u.line}` : "route table (no source location)"}</td></tr>`).join("")}</tbody></table>` : ""}
${c.lowConfidenceCandidates ? `<p>${c.lowConfidenceCandidates} further low-confidence candidates were found but not tested (re-run with <code>--heuristic</code>).</p>` : ""}
${c.hints.length ? `<p><b>Prefix hints</b></p><ul class="note">${li(c.hints)}</ul>` : ""}
${c.warnings.length ? `<p><b>Warnings</b></p><ul class="note">${li(c.warnings)}</ul>` : ""}
<p><b>Limitations</b></p><ul class="note">${li(c.limitations)}</ul>
</div>`;
}
var LEAK_TITLES = {
  secret: "Secrets and credentials",
  "connection-string": "Connection strings",
  "db-schema": "Database schema (tables, columns, constraints)",
  sql: "SQL statements",
  "internal-package": "Internal packages and class names",
  "stack-trace": "Stack traces",
  "file-path": "Server file-system paths",
  "internal-host": "Internal hosts and addresses",
  "cloud-resource": "Cloud resource identifiers",
  pii: "Personal data",
  "debug-page": "Debug or framework error pages",
  version: "Server and framework versions"
};
function leaksHtml(r) {
  const l = r.leaks;
  if (!l?.length) return "";
  const order = ["secret", "connection-string", "db-schema", "sql", "internal-package", "stack-trace", "file-path", "internal-host", "cloud-resource", "pii", "debug-page", "version"];
  const by = /* @__PURE__ */ new Map();
  for (const x of l) by.set(x.category, [...by.get(x.category) ?? [], x]);
  const sevCls = (v) => v === "critical" || v === "high" ? "f" : v === "medium" ? "w" : "n";
  const sections = order.filter((c) => by.has(c)).map((c) => {
    const rows = by.get(c);
    return `<h3>${esc2(LEAK_TITLES[c] ?? c)} <span class="pill">${rows.length}</span></h3><table><thead><tr><th>Severity</th><th>What</th><th>Evidence (masked)</th><th>Endpoint</th><th>Provoked by</th></tr></thead><tbody>${rows.slice(0, 40).map((x) => `<tr><td class="${sevCls(x.severity)}">${esc2(x.severity)}</td><td>${esc2(x.label)}</td><td><code>${esc2(x.evidence)}</code></td><td><code>${esc2(x.endpoint)}</code></td><td>${esc2(x.scenarioId)}: ${esc2(x.probe)} (HTTP ${x.status})</td></tr>`).join("")}</tbody></table>${rows.length > 40 ? `<p class="note">${rows.length - 40} more in the JSON report.</p>` : ""}`;
  }).join("");
  return `<h2>Sensitive information exposed in responses</h2><div class="card"><p><b>${l.length}</b> sensitive detail(s) were found in error responses received during the run. Error bodies must not reveal internal packages, database objects, paths or secrets (CWE-209). Secrets are masked here; the target's own identifiers are shown so they can be located and removed.</p>${sections}</div>`;
}
var SEV_CLS = { critical: "f", high: "f", medium: "w", low: "n" };
function triageHtml(r) {
  const t = r.triage;
  if (!t?.groups.length) return "";
  const rows = t.groups.map((g) => `<tr><td><b>${esc2(g.id)}</b></td><td><span class="sev ${g.severity}">${esc2(g.severity)}</span></td><td>${esc2(g.scenarioId)} ${esc2(g.title)}</td><td>${g.count}</td><td>${esc2(g.pattern)}</td><td>${g.commonPrefix ? `<code>${esc2(g.commonPrefix)}</code>` : ""}${g.commonFile ? `${g.commonPrefix ? "<br>" : ""}<code>${esc2(g.commonFile.file)}</code> (${g.commonFile.count})` : ""}</td></tr>
<tr><td></td><td colspan="5"><details><summary>${g.count} endpoint(s)</summary><p>${g.endpoints.slice(0, 60).map((x) => `<code>${esc2(x)}</code>`).join(" ")}${g.endpoints.length > 60 ? ` and ${g.endpoints.length - 60} more` : ""}</p></details></td></tr>`).join("");
  return `<h2>Findings grouped by likely cause</h2><div class="card"><p>${t.findings} failed check(s); <b>${t.grouped}</b> of them behave identically across several endpoints and fall into <b>${t.groups.length}</b> group(s). The usual cause is one missing guard on a shared router or a shared helper, so fix the shared place before the endpoints one by one. A shared path prefix or source file in the last column is a hint, not proof.</p>
<div class="scroll"><table><thead><tr><th>Group</th><th>Severity</th><th>Check</th><th>Endpoints</th><th>Same behaviour</th><th>Shared</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
function diffHtml(r) {
  const d = r.diff;
  if (!d) return "";
  const list = (title, items, cls) => items.length ? `<h3>${esc2(title)} <span class="pill">${items.length}</span></h3><table><thead><tr><th>Severity</th><th>Check</th><th>Endpoint</th><th>${cls === "fixed" ? "Was" : "Observed"}</th></tr></thead><tbody>${items.slice(0, 100).map((x) => `<tr><td class="${SEV_CLS[x.severity ?? "low"]}">${esc2(x.severity ?? "")}</td><td style="white-space:nowrap">${esc2(x.scenarioId)}</td><td><code>${esc2(x.endpoint)}</code></td><td>${esc2(x.actual)}</td></tr>`).join("")}</tbody></table>${items.length > 100 ? `<p class="note">${items.length - 100} more in the JSON report.</p>` : ""}` : "";
  return `<h2>Changes since the baseline</h2><div class="card"><p>Baseline run: ${esc2(localTime(new Date(d.baseline.startedAt)))}, authprobe ${esc2(d.baseline.version)}, target <code>${esc2(d.baseline.target)}</code>. <b>${d.new.length}</b> new, <b>${d.fixed.length}</b> fixed, <b>${d.persisting}</b> still failing${d.notRetested.length ? `, <b>${d.notRetested.length}</b> not retested this time` : ""}.${d.targetChanged ? " <b>The target differs from the baseline run.</b>" : ""}</p>
${list("New findings", d.new, "new")}${list("Fixed since the baseline", d.fixed, "fixed")}${list("Failed in the baseline, not retested now (skipped, errored or no longer present)", d.notRetested, "gone")}</div>`;
}
function roleMatrixHtml(r) {
  const m = r.roleMatrix;
  if (!m) return "";
  const sym = (c) => {
    const st = c.status === void 0 ? "no response" : `HTTP ${c.status}`;
    if (c.observed === "unclear") return { cls: "SKIP", text: `? ${c.status ?? ""}`.trim(), tip: `${st}: not a clear allow or deny; policy says ${c.expected}` };
    if (c.observed === c.expected) return { cls: "PASS", text: `${c.observed === "allow" ? "\u2713 allowed" : "\u2713 denied"}`, tip: `${st}: as the policy declares (${c.expected})` };
    if (c.expected === "deny") return { cls: "FAIL", text: `\u2717 ESCALATION ${c.status ?? ""}`.trim(), tip: `${st}: policy denies this role` };
    return { cls: "ERROR", text: `! refused ${c.status ?? ""}`.trim(), tip: `${st}: policy allows this role (drift, object-level rule or sample id)` };
  };
  const deviating = m.rows.filter((row) => Object.values(row.cells).some((c) => c.observed !== "unclear" && c.observed !== c.expected));
  const table = (rows) => `<div class="scroll"><table class="matrix"><thead><tr><th>Endpoint</th><th title="answer to a request with no credentials">no credentials</th>${m.roles.map((n) => `<th>${esc2(n)}</th>`).join("")}</tr></thead><tbody>
${rows.map((row) => `<tr><th><code>${esc2(row.endpoint)}</code></th><td class="m ${row.anonymous === void 0 ? "SKIP" : row.anonymous >= 200 && row.anonymous < 300 ? "FAIL" : "PASS"}" title="${row.anonymous === void 0 ? "not probed" : `HTTP ${row.anonymous}`}">${row.anonymous ?? "\u2013"}</td>${m.roles.map((n) => {
    const c = sym(row.cells[n]);
    return `<td class="m ${c.cls}" title="${esc2(c.tip)}">${esc2(c.text)}</td>`;
  }).join("")}</tr>`).join("\n")}
</tbody></table></div>`;
  const t = m.summary;
  return `<h2>Role access matrix</h2><div class="card"><p>Each role was sent to every non-public endpoint with its own token and the answer compared with the policy you declared. <b>${t.escalations}</b> escalation(s) (a role reached something its policy denies), <b>${t.blocked}</b> refusal(s) where the policy allows access, <b>${t.unclear}</b> unclear answer(s) (400/422, 404/405/410, redirects or server errors say nothing certain about authorization), <b>${t.matches}</b> as declared. Left out: ${m.skipped.public} public, ${m.skipped.mutating} mutating (need <code style="white-space:nowrap">--include-mutating</code>), ${m.skipped.relative} relative duplicates, ${m.skipped.reset} data-reset routes${m.skipped.resetRoutes?.length ? ` (<code>${esc2(m.skipped.resetRoutes.join(", "))}</code>; add <code>--include-reset</code> to probe ${m.skipped.resetRoutes.length === 1 ? "it" : "them"})` : ""}.</p>
${m.warnings.length ? `<ul class="note">${m.warnings.map((w) => `<li><b>Check this first:</b> ${esc2(w)}</li>`).join("")}</ul>` : ""}
${deviating.length ? `<h3>Deviations from the policy <span class="pill">${deviating.length}</span></h3>${table(deviating)}` : "<p>No role deviated from its declared policy on any conclusive answer.</p>"}
<details><summary>Full matrix (${m.rows.length} endpoints x ${m.roles.length} roles)</summary>${table(m.rows)}</details></div>`;
}
function reproHtml(list) {
  const withRepro = list.filter((x) => x.repro);
  if (!withRepro.length) return "";
  return `<details><summary>Reproduce (${Math.min(3, withRepro.length)} of ${withRepro.length})</summary><p class="note">Set <code>VALID_TOKEN</code>, <code>LOW_PRIV_TOKEN</code> and the other variables named below to your own test tokens first (<code>export VALID_TOKEN=...</code>). Tokens the probe forged are described, not printed.</p>${withRepro.slice(0, 3).map((x) => `<p><code>${esc2(x.endpoint)}</code></p><pre>${esc2(x.repro)}</pre>`).join("")}${withRepro.length > 3 ? `<p class="note">${withRepro.length - 3} more in the JSON report.</p>` : ""}</details>`;
}
var SEV_ORDER = ["critical", "high", "medium", "low"];
var safeUrl = (u) => /^https?:\/\//.test(u) ? u : "#";
function toHtml(r) {
  const s = r.summary;
  const meta2 = new Map(r.scenarios.map((m) => [m.id, m]));
  const fails = r.results.filter((x) => x.status === "FAIL");
  const executed2 = s.pass + s.fail;
  const passRate = executed2 ? Math.round(s.pass / executed2 * 100) : 0;
  const sevCount = Object.fromEntries(SEV_ORDER.map((v) => [v, 0]));
  const byScenario = /* @__PURE__ */ new Map();
  for (const x of fails) {
    byScenario.set(x.scenarioId, [...byScenario.get(x.scenarioId) ?? [], x]);
  }
  for (const [id, list] of byScenario) for (const x of list) sevCount[x.severity ?? meta2.get(id).severity] += 1;
  const endpoints = [...new Set(r.results.map((x) => x.endpoint))];
  const ran = new Set(r.results.filter((x) => x.status !== "SKIP").map((x) => x.scenarioId));
  const scenarioCols = r.scenarios.filter((m) => r.results.some((x) => x.scenarioId === m.id));
  const hasSevere = sevCount.critical + sevCount.high > 0;
  const posture = fails.length === 0 ? { cls: "ok", title: "No findings", text: `All ${executed2} executed checks passed. ${s.skip} checks were not applicable or lacked inputs; see coverage below.` } : hasSevere ? { cls: "bad", title: "Action required", text: `${byScenario.size} distinct weakness${byScenario.size === 1 ? "" : "es"} affecting ${new Set(fails.map((x) => x.endpoint)).size} endpoint(s), including ${sevCount.critical} critical and ${sevCount.high} high severity result(s).` } : { cls: "warn", title: "Needs attention", text: `${byScenario.size} lower-severity weakness${byScenario.size === 1 ? "" : "es"} found across ${new Set(fails.map((x) => x.endpoint)).size} endpoint(s).` };
  const bar = (n, cls) => n ? `<span class="seg ${cls}" style="flex:${n}" title="${cls}: ${n}"></span>` : "";
  const topSev = (id, list) => list.reduce((best, x) => SEV_ORDER.indexOf(x.severity ?? meta2.get(id).severity) < SEV_ORDER.indexOf(best) ? x.severity ?? meta2.get(id).severity : best, meta2.get(id).severity);
  const findings = [...byScenario.entries()].sort((a, b) => SEV_ORDER.indexOf(topSev(a[0], a[1])) - SEV_ORDER.indexOf(topSev(b[0], b[1])) || a[0].localeCompare(b[0])).map(([id, list], i) => {
    const m = { ...meta2.get(id), severity: topSev(id, list) };
    const rows = list.map((x) => `<tr><td><code>${esc2(x.endpoint)}</code></td><td>${esc2(x.evidence?.note ?? "")}</td><td>${esc2(x.actual)}</td></tr>`).join("");
    const refs = m.references.map((u) => `<a href="${esc2(safeUrl(u))}" rel="noopener noreferrer">${esc2(u.replace(/^https?:\/\//, ""))}</a>`).join(" \xB7 ");
    return `<article class="finding ${m.severity}">
  <header><span class="sev ${m.severity}">${esc2(m.severity)}</span><h3>F-${String(i + 1).padStart(2, "0")} \xB7 ${esc2(m.title)}</h3><span class="fid">${esc2(m.id)}</span></header>
  <p class="tags">${[...m.cwe, ...m.owasp].map((t) => `<span class="chip">${esc2(t)}</span>`).join("")}</p>
  <p>${esc2(m.description)}</p>
  <table class="evidence"><thead><tr><th>Affected endpoint</th><th>Probe</th><th>Observed</th></tr></thead><tbody>${rows}</tbody></table>
  ${reproHtml(list)}
  <div class="fix"><b>Recommended fix</b><p>${esc2(m.remediation)}</p></div>
  <p class="refs">${refs}</p>
</article>`;
  }).join("\n") || '<p class="empty">No failed checks. Nothing to remediate.</p>';
  const cell = (ep, id) => {
    const rs = r.results.filter((x) => x.endpoint === ep && x.scenarioId === id);
    const st = rs.some((x) => x.status === "FAIL") ? "FAIL" : rs.some((x) => x.status === "ERROR") ? "ERROR" : rs.some((x) => x.status === "PASS") ? "PASS" : "SKIP";
    const sym = { PASS: "\u2713", FAIL: "\u2717", ERROR: "!", SKIP: "\u2013" }[st];
    const why = rs.find((x) => x.status === st)?.actual ?? "";
    return `<td class="m ${st}" title="${esc2(`${id} ${st}${why ? ": " + why : ""}`)}">${sym}</td>`;
  };
  const matrix = `<div class="scroll"><table class="matrix"><thead><tr><th>Endpoint</th>${scenarioCols.map((m) => `<th title="${esc2(m.title)}">${esc2(m.id.replace("AUTH-", "A").replace("AUTHZ-", "Z"))}</th>`).join("")}</tr></thead><tbody>
${endpoints.map((ep) => `<tr><th><code>${esc2(ep)}</code></th>${scenarioCols.map((m) => cell(ep, m.id)).join("")}</tr>`).join("\n")}
</tbody></table></div>
<p class="legend"><span class="m PASS">\u2713</span> passed <span class="m FAIL">\u2717</span> failed <span class="m ERROR">!</span> error <span class="m SKIP">\u2013</span> not applicable / missing input. Hover a cell for details.</p>`;
  const scenarioList = scenarioCols.map((m) => `<tr><td><b>${esc2(m.id)}</b></td><td>${esc2(m.title)}</td><td><span class="sev ${m.severity}">${esc2(m.severity)}</span></td><td>${ran.has(m.id) ? "executed" : "not executed (inputs missing)"}</td><td>${esc2([...m.cwe, ...m.owasp].join(", "))}</td></tr>`).join("");
  const all = r.results.map((x) => `<tr class="${x.status}"><td>${esc2(x.scenarioId)}</td><td><code>${esc2(x.endpoint)}</code></td><td>${x.status}</td><td>${esc2(x.expected)}</td><td>${esc2(x.actual)}</td></tr>`).join("\n");
  const started = new Date(r.startedAt), finished = new Date(r.finishedAt);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>API Authentication &amp; Authorization Assessment - ${esc2(r.target)}</title>
<style>.pill{display:inline-block;background:#eee;border-radius:10px;padding:0 8px;font-size:12px;font-weight:600}td.f{color:#b00020;font-weight:600}td.w{color:#9a6700;font-weight:600}td.n{color:#555}
:root{--ink:#16202a;--mut:#5b6773;--line:#dde3ea;--bg:#f5f7fa;--card:#fff;--crit:#8f1d2c;--high:#c8402b;--med:#c98a10;--low:#2f6fa5;--ok:#1d7a4b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:1040px;margin:0 auto;padding:0 24px 56px}
.hero{background:linear-gradient(135deg,#10253d,#1d4468);color:#fff;padding:36px 0 32px}.hero .wrap{padding-bottom:0}
.hero h1{margin:0 0 6px;font-size:26px;letter-spacing:-.2px}.hero p{margin:2px 0;color:#c9d6e4}.hero code{color:#fff;background:rgba(255,255,255,.12);padding:1px 6px;border-radius:4px}
h2{margin:36px 0 12px;font-size:19px;border-bottom:2px solid var(--line);padding-bottom:6px}h3{margin:0;font-size:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:18px 20px}
.posture{display:flex;gap:18px;align-items:center;margin-top:-26px}.posture .badge{font-weight:700;padding:8px 16px;border-radius:8px;color:#fff;white-space:nowrap}
.posture.ok .badge{background:var(--ok)}.posture.warn .badge{background:var(--med)}.posture.bad .badge{background:var(--crit)}.posture p{margin:0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-top:14px}.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.stat b{display:block;font-size:26px;line-height:1.1}.stat span{color:var(--mut);font-size:12px;text-transform:uppercase;letter-spacing:.4px}
.stat.critical b{color:var(--crit)}.stat.high b{color:var(--high)}.stat.medium b{color:var(--med)}.stat.low b{color:var(--low)}
.bar{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--line);margin:10px 0 4px}.seg.PASS{background:var(--ok)}.seg.FAIL{background:var(--crit)}.seg.SKIP{background:#aab4bf}.seg.ERROR{background:var(--med)}
.sev{display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#fff;padding:2px 8px;border-radius:999px}
.sev.critical{background:var(--crit)}.sev.high{background:var(--high)}.sev.medium{background:var(--med)}.sev.low{background:var(--low)}
.finding{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--low);border-radius:10px;padding:16px 20px;margin:14px 0;page-break-inside:avoid}
.finding.critical{border-left-color:var(--crit)}.finding.high{border-left-color:var(--high)}.finding.medium{border-left-color:var(--med)}
.finding header{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.finding .fid{margin-left:auto;color:var(--mut);font-size:12px}
.chip{display:inline-block;background:#eef2f6;border:1px solid var(--line);border-radius:4px;font-size:12px;padding:1px 7px;margin:0 6px 4px 0;color:#34424f}.tags{margin:8px 0 0}
table{border-collapse:collapse;width:100%}td,th{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top;font-size:13px}th{background:#eef2f6}
.fix{background:#eef7f1;border:1px solid #cfe6d8;border-radius:8px;padding:8px 14px;margin-top:12px}.fix p{margin:4px 0 0}.refs{font-size:12px;color:var(--mut);margin-bottom:0}.refs a{color:var(--low)}
.matrix th:first-child{min-width:240px}.matrix td.m,.m{text-align:center;font-weight:700;width:38px}.scroll{overflow-x:auto}
.m.PASS{background:#e3f3ea;color:var(--ok)}.m.FAIL{background:#fbe3e6;color:var(--crit)}.m.ERROR{background:#fdf0d2;color:var(--med)}.m.SKIP{background:#f1f3f5;color:#8a96a3}
.legend{font-size:12px;color:var(--mut)}.legend .m{display:inline-block;padding:0 8px;border-radius:4px;margin-left:8px}
tr.PASS td:nth-child(3){color:var(--ok)}tr.FAIL td:nth-child(3){color:var(--crit);font-weight:700}
details{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 16px}summary{cursor:pointer;font-weight:600}
.note li{margin:4px 0}pre{background:#10253d;color:#e6eef7;border-radius:8px;padding:10px 12px;overflow-x:auto;font-size:12px;white-space:pre}.foot{margin-top:40px;color:var(--mut);font-size:12px;border-top:1px solid var(--line);padding-top:12px}
@media print{body{background:#fff}.hero{background:#10253d!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}details{display:block}.seg,.sev,.m,.badge{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="hero"><div class="wrap"><h1>API Authentication &amp; Authorization Assessment</h1>
<p>Target <code>${esc2(r.target)}</code></p>
<p>${esc2(localTime(started))} \xB7 duration ${Math.max(0, Math.round((finished.getTime() - started.getTime()) / 1e3))}s \xB7 ${esc2(r.tool.name)} ${esc2(r.tool.version)}</p></div></div>
<div class="wrap">
<section class="card posture ${posture.cls}"><span class="badge">${esc2(posture.title)}</span><p>${esc2(posture.text)}</p></section>
<div class="grid">
<div class="stat critical"><b>${sevCount.critical}</b><span>Critical</span></div><div class="stat high"><b>${sevCount.high}</b><span>High</span></div>
<div class="stat medium"><b>${sevCount.medium}</b><span>Medium</span></div><div class="stat low"><b>${sevCount.low}</b><span>Low</span></div>
<div class="stat"><b>${endpoints.length}</b><span>Endpoints</span></div><div class="stat"><b>${passRate}%</b><span>Pass rate (executed)</span></div></div>
<div class="bar" role="img" aria-label="Outcome distribution">${bar(s.pass, "PASS")}${bar(s.fail, "FAIL")}${bar(s.error, "ERROR")}${bar(s.skip, "SKIP")}</div>
<p class="legend">${s.total} checks: ${s.pass} passed \xB7 ${s.fail} failed \xB7 ${s.error} errors \xB7 ${s.skip} skipped</p>

${leaksHtml(r)}
${coverageHtml(r)}
${inventoryHtml(r)}
${roleMatrixHtml(r)}
${diffHtml(r)}
${triageHtml(r)}
<h2>Findings</h2>
${findings}

<h2>Coverage matrix</h2>
${matrix}

<h2>Checks performed</h2>
<div class="scroll"><table><thead><tr><th>ID</th><th>Check</th><th>Severity</th><th>Status</th><th>Mapping</th></tr></thead><tbody>${scenarioList}</tbody></table></div>

<h2>Scope, method and limitations</h2>
<ul class="note">
<li>Black-box checks that replay standards-based attack patterns (OWASP API Security Top 10 2023, RFC 6750, RFC 8725, CWE) and compare the HTTP response to the expected secure behaviour.</li>
<li>Safe by default: only read-only methods were probed unless mutating methods were explicitly enabled; credentials were supplied through the environment and are redacted from this report.</li>
<li>Results are signals, not proof of exploitability. A passed check does not guarantee the absence of weaknesses, and skipped checks were not evaluated.</li>
<li>This report is not a substitute for a full penetration test or code review.</li>
</ul>

<h2>Appendix: all results</h2>
<details><summary>${r.results.length} individual results</summary><div class="scroll"><table><thead><tr><th>Check</th><th>Endpoint</th><th>Status</th><th>Expected</th><th>Observed</th></tr></thead><tbody>
${all}
</tbody></table></div></details>
<p class="foot">Generated by ${esc2(r.tool.name)} ${esc2(r.tool.version)} \xB7 open source, Apache-2.0 \xB7 Finished ${esc2(localTime(finished))}</p>
</div></body></html>`;
}

// src/settings.ts
import { existsSync as existsSync4, readFileSync as readFileSync8 } from "node:fs";
var SECRETISH2 = /(secret|password|passwd|api[-_]?key)$|^token$|^(refresh|id|access)-token$/i;
function envName(opt) {
  return "AUTHPROBE_" + opt.toUpperCase().replace(/-/g, "_");
}
function arrayFor(opt, val, types, src) {
  const t = types[opt];
  if (!t) throw new Error(`${src}: unknown option "${opt}"`);
  if (SECRETISH2.test(opt) && !opt.endsWith("-env")) throw new Error(`${src}: "${opt}" would hold a secret; put the secret in an environment variable and name it with the matching *-env option`);
  if (t.type === "boolean") {
    if (typeof val !== "boolean" && val !== "true" && val !== "false" && val !== "1" && val !== "0") throw new Error(`${src}: "${opt}" must be true or false`);
    return val === true || val === "true" || val === "1" ? [`--${opt}`] : [];
  }
  const vals = Array.isArray(val) ? val : [val];
  if (vals.some((x) => typeof x === "object" && x !== null)) throw new Error(`${src}: "${opt}" must be a string, number or list of them`);
  if (vals.length > 1 && !t.multiple) throw new Error(`${src}: "${opt}" takes a single value`);
  return vals.flatMap((x) => [`--${opt}`, String(x)]);
}
function settingsArgv(argv, types, env, rcPath) {
  const given = (o) => argv.some((a) => a === `--${o}` || a.startsWith(`--${o}=`));
  const notes = [];
  const out = [];
  const file = rcPath ?? (existsSync4(".authproberc.json") ? ".authproberc.json" : void 0);
  const claimed = /* @__PURE__ */ new Set();
  for (const opt of Object.keys(types)) {
    const val = env[envName(opt)];
    if (val === void 0 || val === "" || given(opt) || opt === "help" || opt === "version") continue;
    out.push(...arrayFor(opt, val, types, envName(opt)));
    claimed.add(opt);
  }
  if (claimed.size) notes.push(`${claimed.size} setting(s) from AUTHPROBE_* environment variables`);
  if (file) {
    let raw;
    try {
      raw = JSON.parse(readFileSync8(file, "utf8"));
    } catch (e) {
      throw new Error(`${file}: ${e.message}`);
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${file}: expected a JSON object of option names`);
    let n = 0;
    for (const [k, val] of Object.entries(raw)) {
      const opt = k.replace(/^--/, "");
      if (opt.startsWith("_") || opt === "comment") continue;
      if (val === null) continue;
      const a = arrayFor(opt, val, types, file);
      if (given(opt) || claimed.has(opt)) continue;
      out.push(...a);
      n++;
    }
    if (n) notes.push(`${n} setting(s) from ${file}`);
  }
  return { args: out, notes };
}
var INIT_TEMPLATE = {
  comment: "authprobe settings. Command-line flags and AUTHPROBE_* environment variables override these. Never put a token here; name the environment variable that holds it.",
  "base-url": "http://localhost:3000",
  repo: ".",
  "token-env": "AUTHPROBE_TOKEN",
  "no-mutating": true,
  "fail-on": "high",
  out: "authprobe-report",
  format: "json,html"
};

// src/report/packet.ts
var ORDER = ["critical", "high", "medium", "low"];
var esc3 = (s) => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
function skipReasons(r) {
  const m = /* @__PURE__ */ new Map();
  for (const x of r.results) {
    if (x.status !== "SKIP") continue;
    const reason = (x.actual || "no reason recorded").replace(/\s+/g, " ").replace(/\b\d+\b/g, "#").slice(0, 140);
    const k = `${x.scenarioId}|${reason}`;
    const e = m.get(k);
    if (e) e.count++;
    else m.set(k, { scenarioId: x.scenarioId, reason, count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}
function toPacket(r) {
  const meta2 = new Map(r.scenarios.map((s) => [s.id, s]));
  const fails = r.results.filter((x) => x.status === "FAIL");
  const errors = r.results.filter((x) => x.status === "ERROR");
  const sev = (x) => x.severity ?? meta2.get(x.scenarioId)?.severity ?? "medium";
  const L = [];
  const c = r.coverage;
  L.push(`# authprobe review packet`, "");
  L.push(`- Target: ${r.target}`, `- Run: ${r.startedAt} to ${r.finishedAt}`, `- Tool: ${r.tool.name} ${r.tool.version}`);
  L.push(`- Result: ${r.summary.total} checks - ${r.summary.pass} pass, ${r.summary.fail} fail, ${r.summary.skip} skip, ${r.summary.error} error`, "");
  L.push("## 1. What this run covers", "");
  if (c) {
    L.push(`- Endpoints discovered: ${c.discovered}; tested: ${c.tested}.`);
    L.push(`- Sources: ${c.bySource.both} in both spec and code, ${c.bySource.specOnly} spec only, ${c.bySource.codeOnly} code only.`);
    if (c.authReached !== void 0) L.push(`- Authentication was actually evaluated (a 401/403 or a 2xx came back) on ${c.authReached} of ${c.tested} tested endpoints.`);
    L.push(`- Not tested: ${c.skipped.public} public, ${c.skipped.mutating} write endpoints left out, ${c.skipped.other} other.`);
    if (c.authNotReached?.length) L.push(`- **Auth not evaluated** (only 400/404/5xx answers) on ${c.authNotReached.length} endpoint(s): ${c.authNotReached.slice(0, 15).map((x) => `\`${x.endpoint}\``).join(", ")}${c.authNotReached.length > 15 ? ", ..." : ""}. These are not proven safe.`);
    for (const w of c.warnings) L.push(`- Warning: ${w}`);
  } else L.push("- No coverage information was recorded.");
  if (r.rateLimited) L.push(`- ${r.rateLimited} probe(s) were rate limited and are reported as SKIP.`);
  if (r.csrfBlocked) L.push(`- ${r.csrfBlocked} write probe(s) were stopped by CSRF protection before authentication was evaluated.`);
  L.push("");
  L.push("## 2. Findings", "");
  if (!fails.length) L.push("No failing checks.", "");
  for (const s of ORDER) {
    const list = fails.filter((x) => sev(x) === s);
    if (!list.length) continue;
    L.push(`### ${s[0].toUpperCase() + s.slice(1)} (${list.length})`, "");
    L.push("| Rule | Endpoint | Expected | Observed | Source |", "|---|---|---|---|---|");
    for (const x of list.slice(0, 200)) L.push(`| ${x.scenarioId} | \`${esc3(x.endpoint)}\` | ${esc3(x.expected)} | ${esc3(x.actual)} | ${x.location ? `${x.location.file}:${x.location.line}` : ""} |`);
    if (list.length > 200) L.push(`| | ${list.length - 200} more in report.json | | | |`);
    L.push("");
  }
  const ruleIds = [...new Set(fails.map((x) => x.scenarioId))];
  if (ruleIds.length) {
    L.push("### How to fix, by rule", "");
    for (const id of ruleIds) {
      const m = meta2.get(id);
      if (m) L.push(`- **${id} ${m.title}** (${[...m.cwe, ...m.owasp].join(", ")}): ${m.remediation}`);
    }
    L.push("");
  }
  const repros = fails.filter((x) => x.repro).sort((a, b) => ORDER.indexOf(sev(a)) - ORDER.indexOf(sev(b))).slice(0, 5);
  if (repros.length) {
    L.push("### Reproduce the top findings", "", "Credentials appear as placeholders; export your own before running.", "");
    for (const x of repros) L.push(`${x.scenarioId} ${x.endpoint}`, "```", x.repro, "```");
    L.push("");
  }
  if (r.triage?.groups.length) {
    L.push("## 3. Shared causes", "", "Findings that share a pattern usually have one fix:", "");
    for (const g of r.triage.groups.slice(0, 15)) L.push(`- ${g.scenarioId}: ${g.count} endpoints - ${g.pattern}${g.commonPrefix ? ` (under \`${g.commonPrefix}\`)` : ""}${g.commonFile ? ` (mostly \`${g.commonFile.file}\`)` : ""}`);
    L.push("");
  }
  if (r.guardCheck) {
    const g = r.guardCheck;
    L.push("## 4. Source versus service", "", `Guard markers found near ${g.guarded} route(s), an anonymous marker near ${g.anonymous}, nothing near ${g.unknown}. This is a text match on the route's own decorators and signature; it does not see class-level, group-level or global middleware.`, "");
    for (const x of g.contradictions) L.push(`- Declared guard, answered 2xx without credentials: \`${x.endpoint}\` (${x.where}; ${x.evidence})`);
    for (const x of g.corroborated.slice(0, 20)) L.push(`- No guard in code and open at runtime: \`${x.endpoint}\` (${x.where})`);
    for (const x of g.refusedDespiteAnonymous) L.push(`- Marked anonymous but refused: \`${x.endpoint}\` (${x.where})`);
    L.push("");
  }
  if (r.roleMatrix) {
    const m = r.roleMatrix;
    const rows = m.rows;
    L.push("## 5. Roles", "", `${m.roles.length} role(s) over ${rows.length} endpoint(s): ${m.summary.escalations} escalation(s), ${m.summary.blocked} refused where the policy allows, ${m.summary.unclear} unclear, ${m.summary.matches} as declared.`, "");
    for (const w of m.warnings) L.push(`- ${w}`);
    L.push("");
  }
  if (errors.length) {
    L.push("## 6. Checks that could not decide", "", "An ERROR means the request did not reach the authentication layer or the check failed to run. Fix the request (body, query, headers) and rerun; do not count these as passes.", "");
    for (const x of errors.slice(0, 30)) L.push(`- ${x.scenarioId} \`${x.endpoint}\`: ${x.actual}`);
    if (errors.length > 30) L.push(`- ... ${errors.length - 30} more in report.json`);
    L.push("");
  }
  const sk = skipReasons(r);
  if (sk.length) {
    L.push("## 7. Why checks were skipped", "", `${r.summary.skip} check(s) did not run or could not decide. A skip is not a pass; the main reasons:`, "", "| Rule | Checks | Reason |", "|---|---|---|");
    for (const s of sk.slice(0, 15)) L.push(`| ${s.scenarioId} | ${s.count} | ${esc3(s.reason)} |`);
    L.push("");
  }
  if (r.created?.length) {
    L.push("## 8. Records this run created", "", `Run id \`${r.runId ?? ""}\` (sent as the X-Authprobe-Run header on every request). These POSTs were answered 2xx with an id or Location; delete them from the test data:`, "");
    for (const c2 of r.created.slice(0, 100)) L.push(`- ${c2.request} -> HTTP ${c2.status}${c2.id ? `, id ${c2.id}` : ""}${c2.location ? `, ${c2.location}` : ""}`);
    if (r.created.length > 100) L.push(`- ... ${r.created.length - 100} more in report.json`);
    L.push("");
  }
  if (r.leaks?.length) {
    L.push("## 9. Sensitive details seen in responses", "");
    for (const l of r.leaks.slice(0, 20)) L.push(`- ${l.severity}: ${l.label} (${l.category}) on \`${l.endpoint}\` via ${l.probe}`);
    L.push("");
  }
  L.push(
    "## Reviewer checklist",
    "",
    "- [ ] Every endpoint that should need authentication appears in section 1 as tested, with authentication evaluated.",
    "- [ ] Every finding above has an owner and a fix, or a written reason it is accepted.",
    "- [ ] Public endpoints were intentionally public (sign-in, health, docs), not forgotten.",
    "- [ ] Roles in section 5 match the real permission model, and each escalation is explained.",
    "- [ ] The run used the target and credentials the reviewer expects, and nothing was run against production without approval.",
    "",
    "## Limits of this evidence",
    "",
    "A pass means the tested requests were refused or allowed as expected, not that the endpoint is safe. authprobe does not read business logic, does not see authorization done deep inside a handler for data it did not request, and tests only what it discovered. Findings are evidence for a reviewer, not a verdict.",
    ""
  );
  return L.join("\n");
}

// src/triage.ts
var SEVERITIES = ["critical", "high", "medium", "low"];
function normalizeObservation(s) {
  return s.replace(/\[host-wide check\]/g, "").split(/(HTTP \d{3})/).map((part, i) => i % 2 ? part : part.replace(/\b[0-9a-f]{8,}\b/gi, "#").replace(/\d+/g, "#")).join("").replace(/\s+/g, " ").trim().slice(0, 160);
}
function commonPathPrefix(endpoints) {
  const segs = endpoints.map((e) => e.slice(e.indexOf(" ") + 1).split("/").filter(Boolean));
  if (segs.length < 2) return void 0;
  const first = segs[0];
  const out = [];
  for (let i = 0; i < first.length; i++) {
    if (segs.every((s) => s[i] === first[i] && !s[i].startsWith("{"))) out.push(first[i]);
    else break;
  }
  return out.length ? `/${out.join("/")}` : void 0;
}
function groupFindings(r) {
  const meta2 = new Map(r.scenarios.map((m) => [m.id, m]));
  const fails = r.results.filter((x) => x.status === "FAIL");
  const sevOf = (x) => x.severity ?? meta2.get(x.scenarioId)?.severity ?? "low";
  const by = /* @__PURE__ */ new Map();
  for (const x of fails) {
    const k = `${x.scenarioId}|${sevOf(x)}|${normalizeObservation(x.actual)}`;
    by.set(k, [...by.get(k) ?? [], x]);
  }
  const groups = [];
  for (const [, list] of by) {
    if (list.length < 2) continue;
    const endpoints = [...new Set(list.map((x) => x.endpoint))];
    if (endpoints.length < 2) continue;
    const files = /* @__PURE__ */ new Map();
    for (const x of list) if (x.location?.file) files.set(x.location.file, (files.get(x.location.file) ?? 0) + 1);
    const top = [...files.entries()].sort((a, b) => b[1] - a[1])[0];
    groups.push({
      id: "",
      scenarioId: list[0].scenarioId,
      title: meta2.get(list[0].scenarioId)?.title ?? list[0].scenarioId,
      severity: sevOf(list[0]),
      count: endpoints.length,
      pattern: list[0].actual.replace(/\s*\[host-wide check\]/, "").slice(0, 160),
      endpoints,
      ...commonPathPrefix(endpoints) ? { commonPrefix: commonPathPrefix(endpoints) } : {},
      ...top && top[1] >= 2 && top[1] / list.length >= 0.6 ? { commonFile: { file: top[0], count: top[1] } } : {},
      ...list.find((x) => x.repro)?.repro ? { repro: list.find((x) => x.repro).repro } : {}
    });
  }
  groups.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.count - a.count || a.scenarioId.localeCompare(b.scenarioId));
  groups.forEach((g, i) => {
    g.id = `G${i + 1}`;
  });
  return { groups, findings: fails.length, grouped: groups.reduce((n, g) => n + g.count, 0) };
}
function parseBaseline(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    throw new Error(`not valid JSON: ${e.message}`);
  }
  if (!doc || !Array.isArray(doc.results) || !doc.tool || typeof doc.startedAt !== "string") throw new Error("this does not look like an authprobe report.json");
  return doc;
}
function diffReports(cur, base) {
  const key = (x) => `${x.scenarioId}|${x.endpoint}`;
  const metaOf = (rep) => new Map(rep.scenarios.map((m) => [m.id, m]));
  const cm = metaOf(cur);
  const bm = metaOf(base);
  const item = (x, m) => ({ scenarioId: x.scenarioId, endpoint: x.endpoint, severity: x.severity ?? m.get(x.scenarioId)?.severity, actual: x.actual });
  const curFail = /* @__PURE__ */ new Map();
  for (const x of cur.results) if (x.status === "FAIL" && !curFail.has(key(x))) curFail.set(key(x), x);
  const baseFail = /* @__PURE__ */ new Map();
  for (const x of base.results) if (x.status === "FAIL" && !baseFail.has(key(x))) baseFail.set(key(x), x);
  const curAll = /* @__PURE__ */ new Map();
  for (const x of cur.results) curAll.set(key(x), [...curAll.get(key(x)) ?? [], x]);
  const out = {
    baseline: { startedAt: base.startedAt, version: base.tool.version, target: base.target },
    targetChanged: cur.target !== base.target,
    new: [],
    fixed: [],
    notRetested: [],
    persisting: 0
  };
  for (const [k, x] of curFail) {
    if (baseFail.has(k)) out.persisting++;
    else out.new.push(item(x, cm));
  }
  for (const [k, x] of baseFail) {
    if (curFail.has(k)) continue;
    const now = curAll.get(k) ?? [];
    if (now.some((y) => y.status === "PASS")) out.fixed.push(item(x, bm));
    else out.notRetested.push(item(x, bm));
  }
  const rank = (d) => SEVERITIES.indexOf(d.severity ?? "low");
  for (const l of [out.new, out.fixed, out.notRetested]) l.sort((a, b) => rank(a) - rank(b) || a.endpoint.localeCompare(b.endpoint));
  return out;
}

// src/cli.ts
var HELP = `authprobe ${VERSION} - API authentication/authorization test harness

Usage: authprobe --base-url <url> --i-have-authorization [options]
       authprobe --list [--repo <dir>]                 (dry run: show what would be tested, no requests)

With no --openapi/--endpoints, authprobe scans the current directory (or --repo) and discovers endpoints from
OpenAPI/Swagger (JSON or YAML), Postman collections and route definitions in source code (JS/TS, Python, Java,
Kotlin, Scala, C#, Go, Ruby, PHP, Rust, Elixir, Swift, C++ and more).

Target
  --base-url <url>            API base URL (required unless --list)
  --repo <dir>                directory to scan for endpoints (default: current directory)
  --openapi <file>            OpenAPI 3.x / Swagger 2 document (JSON or YAML); adds to discovery
  --endpoints <file>          text file with "METHOD /path" lines, or a route dump the framework printed itself (Fastify printRoutes(), express-list-endpoints
                              JSON, flask routes: detected automatically); adds to discovery. With a spec this shows which documented routes the app does not register
  --exclude <a,b>             extra directory/file names to skip while scanning
  --prefix <path>             mount prefix to prepend to routes found in code (e.g. /api)
  --rules <file>              custom route patterns (default: ./authprobe.rules.json if present)
  --heuristic                 also test low-confidence "looks like a route" candidates (unknown frameworks)
  --include-tests             also scan test directories/files (skipped by default: they call routes, not define them)
  --no-code-scan              only read spec files, not source code
  --no-discover               do not scan the repository at all
  --list                      print the discovered endpoints and exit; sends no requests
  --fail-undocumented         exit 1 if code defines endpoints that no spec documents
  --public <p1,p2,*>          paths that are intentionally public (trailing * = prefix)
  --accept-400                treat HTTP 400 as a rejection (default: 400/422 is an ERROR because auth was not reached)
  --bodies <file.json>        request bodies per endpoint: {"POST /orders": {...}} (overrides bodies generated from the spec)
  --restricted <p1,p2,*>      paths needing elevated privilege (enables AUTHZ-001; OpenAPI scopes also count)

Credentials (secrets are read from the environment, never from flags)
  --token-env <NAME>          env var holding a valid access token
  --low-priv-token-env <NAME> env var holding a valid but under-privileged token
  --expired-token-env <NAME>  env var holding an expired token
  --other-user-token-env <NAME> valid token of a different user/tenant (BOLA/IDOR check)
  --unlisted-token-env <NAME> valid token issued to a client that is NOT on the API allow-list (AUTHZ-003)
  --unlisted-client-id-env <NAME> --unlisted-client-secret-env <NAME>   fetch that token via --oauth-token-url instead
  --jwt-secret-env <NAME>     HS256 signing secret you own (local/dev/test): mints a valid JWT when none is given
                              and a signed JWT for an unregistered app (AUTHZ-004)
  --jwt-claims <json|file>    claims for the minted JWT, e.g. '{"sub":"alice","scope":"read","client_id":"web"}'
  --owned-resources <file>    "METHOD /concrete/path" lines for resources owned by the --token-env user
  --token-url <url>           token endpoint (alias of --oauth-token-url); secrets may be given directly (see warning) or via *-env:
  --client-id <id> --client-secret <secret>                  valid client      (or --oauth-client-id-env/--oauth-client-secret-env)
  --low-priv-client-id/--low-priv-client-secret              low-privilege client
  --unlisted-client-id/--unlisted-client-secret              client NOT on the API allow-list (AUTHZ-003)
  --other-user-client-id/--other-user-client-secret          second user's client
  --username <u> --password <p> [--oauth-grant password]     user credentials for the password grant
  --oauth-client-auth basic|body|jwt   how clients authenticate to the token URL (jwt = client_secret_jwt assertion)
  --jwt-secret <s> --jwt-client-id <id> --unlisted-jwt-client-id <id>   mint JWTs yourself (local/dev/test)
  --config <file> --env <name>  environment profile from authprobe.config.json (default file name is picked up automatically):
                              base URL, token URL and credential env-var names per environment (e.g. nonprod, prod)
  --oauth-token-url <url>     fetch a token from this token endpoint (non-prod or prod); needs
  --oauth-client-id-env <NAME> --oauth-client-secret-env <NAME> [--oauth-scope <s>]
  --token-cmd <cmd [args]>    command that prints a token on stdout (no shell; single or double quotes group arguments)
  --graphql                   run the GraphQL checks (GQL-001..005) against discovered endpoints named graphql/gql
  --graphql-path <path>       a GraphQL endpoint to test, e.g. /graphql (repeatable; implies --graphql)
  --other-owned-resources <file>  "METHOD /concrete/path" lines for resources owned by the --other-user-token-env user (reverse BOLA, AUTHZ-007)
  --jwks-url <url> | --jwks-file <file>  load the issuer public key from a JWKS (enables RS256 to HS256 confusion probes in JWTX-001)
  --test-body <file.json>     alias of --bodies
  --session-cookie <name>     the API authenticates with a session cookie: the token you supply is sent as "Cookie: <name>=<token>" instead of a bearer
                              header (credential-less probes still send nothing; do NOT put the session in --extra-headers, it would go on every probe)
  --header-env NAME=ENVVAR    send header NAME with the value of environment variable ENVVAR (repeatable; for x-api-key and similar)
  --roles <file.json>         role access matrix (ROLE-001): {"roles": {"admin": {"tokenEnv": "ADMIN_TOKEN", "allow": ["*"]},
                              "patient": {"tokenEnv": "PATIENT_TOKEN", "allow": ["GET /api/v1/me", "/api/v1/patients/{id}/*"], "deny": ["/admin/*"]}}}
                              every role is sent to every endpoint with its own token and compared with its policy (deny wins; * matches anything,
                              {x} one path segment, optional leading METHOD). Tokens come from the environment (tokenEnv) or a command (tokenCmd).

Behaviour
  --scenarios <ids>           comma-separated subset, e.g. AUTH-001,AUTH-004
  --include-reset             let the role matrix also probe routes that look like a whole-database reset (create_db, reseed, wipe...); they run last. Always listed when skipped
  --session-ending <rules>    extra routes that end or switch the session, as comma-separated [METHOD ]pattern rules (logout, signout, revoke... are recognised without it).
                              They run after everything else; with --token-cmd or a role tokenCmd each request gets a fresh token
  --include-mutating          also probe POST/PUT/PATCH/DELETE. ON by default for localhost targets, OFF for any other host (never in production);
                              --no-mutating turns it off. WARNING: the baseline
                              request is sent with your VALID token, so it really executes the operation
                              (e.g. DELETE). Use only against disposable staging data.
  --rate <n>                  max requests per second (default 5; 25 for a local target; 2 for production). A 429 pauses the run and retries.
  --enum-timing-tries <n>     sign-in attempts per user for the ENUM-002 response-time comparison (default 3; 1 = off). Each is a failed sign-in, mind lockout limits
  --deny-status <404,...>     role matrix: also count these statuses as a refusal, but only where the body looks like the answer for a made-up id (apps that hide objects with 404)
  --allow-redirects           role matrix: a redirect that is not to a sign-in page counts as access (redirect after a form post)
  --export-review-packet      also write review-packet.md: one file for a human reviewer (coverage, findings with fixes, repro, checklist)
  --init                      write a starter .authproberc.json in the current directory and exit
  --rc <file>                 settings file of long option names (default ./.authproberc.json); AUTHPROBE_<OPTION> env vars also work, flags win over both
  --timeout <ms>              per-request timeout (default 10000)
  --no-auto-public            OAuth token/introspect/revoke endpoints are treated as public (they authenticate the client); this tests them as bearer-protected instead
  --flows <file>              multi-step checks you write ("A creates, B tries to act"); see docs/FLOWS.md. Write steps need --include-mutating (default on for localhost)
  Session and sign-in checks (each runs when its inputs are given):
  --logout '<METHOD /path>'   SESS-001: logout route (found automatically when a route is named logout/signout). Needs --token-cmd for a disposable token
  --refresh-token-cmd <cmd>   SESS-002: command that prints a FRESH refresh token each time it runs; it is exchanged twice at --refresh-url
  --refresh-url <url|path>    token endpoint for the refresh grant (default: --token-url)
  --login-url <url|path> --login-user <existing user>   ENUM-002: sign-in route and a user that exists; one existing user with a wrong password and one unknown user are sent
  --login-fields <user,password>  field names (default username,password); --login-form sends form-encoded instead of JSON
  ENUM-001 runs by itself when --other-user-token-env (or an other-user client) is set. It uses the concrete ids listed in --owned-resources (e.g. "GET /records/<real id>") and the sample ids of routes with one id parameter.
  OAuth authorization checks: --oauth-authorize-url <url|path> --oauth-client-id <id> --oauth-redirect-uri <registered uri>   (OAUTH-001..003; a signed-in
  session is needed for 002/003: --session-cookie, or --oauth-use-token to send the main token)   OAUTH-004: --oauth-code-cmd <cmd that prints a fresh code> --oauth-token-url <url>
  [--oauth-code-verifier <v>]
  --endpoint-timeout <rules>  per-endpoint timeouts, e.g. '/reports/*=60000,POST /export=120000' (ms; rules as in --roles; first match wins)
  --csrf-cookie <name>        CSRF cookie to fetch and send with state-changing requests (also sent as a header, --csrf-header). Detected automatically
                              when the app sets a cookie named like csrf/xsrf on GET <base-url>/ (or --csrf-url); --no-csrf turns this off
  --csrf-header <name>        header that carries the CSRF token (default: derived from the cookie name, e.g. X-CSRFToken, X-XSRF-TOKEN)
  --csrf-url <path>           path to GET for the CSRF cookie (default /)
  --allow-host <host>         required if --base-url host is not localhost/127.0.0.1

Output
  --format <list>             json,html,sarif,junit (default json,html)
  --out <dir>                 output directory (default ./authprobe-report)
Modules. ON by default: --deep, --graphql (only for GraphQL endpoints), --verb-fuzz, --cors-test. OFF by default: --payload-test, --injection-test.
  --all-modules adds the two that are off; --core-only runs just the 26 core checks; --no-deep, --no-graphql, --no-verb-fuzz, --no-cors-test drop one.
  --verb-fuzz                 8 standard + 2 arbitrary HTTP verbs, no credentials, on every endpoint (mutating verbs need --include-mutating)
  --cors-test                 arbitrary and null Origin; flags reflected origins and credentials with * (once per run)
  --payload-test              oversized body (default 10 MB, --payload-size 10MB|512KB|bytes); expects 413 or 400 (needs --include-mutating; refused in prod)
  --injection-test            8 non-destructive payloads (SQL x3, XSS x2, traversal, null byte, template) in body/path/query (refused in prod)
  --deep                      deep bypass suite: path normalisation (PATH-001), API versions (VER-001), method override/HEAD (METH-001),
                              spoofed headers (SPOOF-001), alternate token channels (CHAN-001), advanced JWT forgeries (JWTX-001),
                              wrong-kind tokens (TOKTYPE-001), 401 conformance (RESP-001), cacheability and cookies (CACHE-001),
                              mass assignment (MASS-001, needs --include-mutating), tenant header (TENANT-001), public-endpoint audit
                              (PUBLIC-001), rate limiting (RATE-001, --burst-size, default 40; 15 in prod), HTTP downgrade (TLS-001)
  --burst-size <n>            requests in the RATE-001 burst (10-500)
  --jwt-public-key <file>     PEM public key of an RS256/ES256 issuer; enables the algorithm-confusion probes in JWTX-001

Request preparation:
  --extra-headers "N: v"      add a header to every request (repeatable); required headers found in source/spec are sent automatically
  --no-auto-headers           do not send discovered required headers
  --content-types <list>      media type per endpoint, e.g. "POST /api/x=application/xml,*=application/json"
  --no-retry-on-415           do not retry with fallback media types after HTTP 415
  --no-auto-correct           do not repair the request body/headers from 400/422 error responses

Always on: security headers (HDR-001, once per run), information leakage (LEAK-001) and LEAK-002, which scans EVERY error response
  of the run for internal packages/classes, database tables/columns/constraints/SQL, stack traces, file paths, internal hosts, cloud ids,
  connection strings, secrets and personal data (secrets are masked in the report).
Extra tokens: --wrong-audience-token-env <NAME>, --wrong-issuer-token-env <NAME> (IdP-issued; for RS256 APIs),
  --id-token-env, --refresh-token-env, --other-env-token-env (e.g. UAT token for a prod run), --revoked-token-env (all must be REJECTED; with --deep).
With --jwt-secret the tool also re-signs claim variants (expired, no exp, future nbf, wrong aud/iss/scope) after proving the server accepts a re-signed control token.

  --fail-on <level>           exit 1 when a finding is at/above: low|medium|high|critical, or
                              any (default) / never
  --baseline <report.json>    compare with an earlier run: the report lists findings that are new, fixed, or no longer retested
  --fail-on-new               with --baseline: exit 1 only for findings that are NEW since the baseline (still honours --fail-on <level>)
  --i-have-authorization      confirm you are permitted to test this target (required)
  --allow-incomplete          do not fail when checks errored or none could be executed
  -h, --help | -v, --version

Exit codes: 0 no findings, 1 findings, 2 usage/runtime error, or the run was incomplete
(some checks errored, or no check could be executed - a security gate must not pass on nothing).
`;
function die(msg) {
  process.stderr.write(`authprobe: ${msg}
`);
  process.exit(2);
}
var OPTIONS = {
  "base-url": { type: "string" },
  openapi: { type: "string" },
  endpoints: { type: "string" },
  public: { type: "string" },
  restricted: { type: "string" },
  bodies: { type: "string" },
  "accept-400": { type: "boolean" },
  "owned-resources": { type: "string" },
  "other-user-token-env": { type: "string" },
  "token-env": { type: "string" },
  "low-priv-token-env": { type: "string" },
  "expired-token-env": { type: "string" },
  "oauth-token-url": { type: "string" },
  "oauth-client-id-env": { type: "string" },
  "oauth-client-secret-env": { type: "string" },
  "oauth-scope": { type: "string" },
  config: { type: "string" },
  "token-url": { type: "string" },
  "client-id": { type: "string" },
  "client-secret": { type: "string" },
  username: { type: "string" },
  password: { type: "string" },
  "low-priv-client-id": { type: "string" },
  "low-priv-client-secret": { type: "string" },
  "unlisted-client-id": { type: "string" },
  "unlisted-client-secret": { type: "string" },
  "other-user-client-id": { type: "string" },
  "other-user-client-secret": { type: "string" },
  "jwt-secret": { type: "string" },
  "jwt-client-id": { type: "string" },
  "unlisted-jwt-client-id": { type: "string" },
  env: { type: "string" },
  "oauth-audience": { type: "string" },
  "oauth-client-auth": { type: "string" },
  "oauth-grant": { type: "string" },
  "oauth-username-env": { type: "string" },
  "oauth-password-env": { type: "string" },
  "low-priv-client-id-env": { type: "string" },
  "low-priv-client-secret-env": { type: "string" },
  "other-user-client-id-env": { type: "string" },
  "other-user-client-secret-env": { type: "string" },
  "unlisted-token-env": { type: "string" },
  "unlisted-client-id-env": { type: "string" },
  "unlisted-client-secret-env": { type: "string" },
  "jwt-secret-env": { type: "string" },
  "jwt-claims": { type: "string" },
  "token-cmd": { type: "string" },
  "header-env": { type: "string", multiple: true },
  "session-cookie": { type: "string" },
  graphql: { type: "boolean" },
  "graphql-path": { type: "string", multiple: true },
  "other-owned-resources": { type: "string" },
  "jwks-url": { type: "string" },
  "jwks-file": { type: "string" },
  "test-body": { type: "string" },
  roles: { type: "string" },
  baseline: { type: "string" },
  "fail-on-new": { type: "boolean" },
  scenarios: { type: "string" },
  "include-mutating": { type: "boolean" },
  "include-reset": { type: "boolean" },
  "session-ending": { type: "string" },
  "no-mutating": { type: "boolean" },
  rate: { type: "string" },
  timeout: { type: "string" },
  "endpoint-timeout": { type: "string" },
  "no-auto-public": { type: "boolean" },
  logout: { type: "string" },
  flows: { type: "string" },
  "refresh-token-cmd": { type: "string" },
  "refresh-url": { type: "string" },
  "login-url": { type: "string" },
  "login-user": { type: "string" },
  "login-fields": { type: "string" },
  "login-form": { type: "boolean" },
  "oauth-authorize-url": { type: "string" },
  "oauth-client-id": { type: "string" },
  "oauth-redirect-uri": { type: "string" },
  "oauth-code-cmd": { type: "string" },
  "oauth-code-verifier": { type: "string" },
  "oauth-use-token": { type: "boolean" },
  "csrf-cookie": { type: "string" },
  "csrf-header": { type: "string" },
  "csrf-url": { type: "string" },
  "no-csrf": { type: "boolean" },
  "allow-host": { type: "string" },
  format: { type: "string" },
  out: { type: "string" },
  "fail-on": { type: "string" },
  "i-have-authorization": { type: "boolean" },
  "allow-incomplete": { type: "boolean" },
  "verb-fuzz": { type: "boolean" },
  "cors-test": { type: "boolean" },
  "payload-test": { type: "boolean" },
  "injection-test": { type: "boolean" },
  "all-modules": { type: "boolean" },
  "payload-size": { type: "string" },
  "extra-headers": { type: "string", multiple: true },
  "no-auto-headers": { type: "boolean" },
  "content-types": { type: "string" },
  "retry-on-415": { type: "boolean" },
  "no-retry-on-415": { type: "boolean" },
  "no-auto-correct": { type: "boolean" },
  "wrong-audience-token-env": { type: "string" },
  "wrong-issuer-token-env": { type: "string" },
  deep: { type: "boolean" },
  "no-deep": { type: "boolean" },
  "no-graphql": { type: "boolean" },
  "no-verb-fuzz": { type: "boolean" },
  "no-cors-test": { type: "boolean" },
  "core-only": { type: "boolean" },
  "burst-size": { type: "string" },
  "jwt-public-key": { type: "string" },
  "id-token-env": { type: "string" },
  "refresh-token-env": { type: "string" },
  "other-env-token-env": { type: "string" },
  "revoked-token-env": { type: "string" },
  repo: { type: "string" },
  exclude: { type: "string" },
  prefix: { type: "string" },
  rules: { type: "string" },
  heuristic: { type: "boolean" },
  "include-tests": { type: "boolean" },
  "no-code-scan": { type: "boolean" },
  "no-discover": { type: "boolean" },
  list: { type: "boolean" },
  "fail-undocumented": { type: "boolean" },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean", short: "v" },
  "export-review-packet": { type: "boolean" },
  "deny-status": { type: "string" },
  "allow-redirects": { type: "boolean" },
  "enum-timing-tries": { type: "string" },
  rc: { type: "string" },
  init: { type: "boolean" }
};
function rcFrom(argv) {
  const i = argv.indexOf("--rc");
  return i >= 0 ? argv[i + 1] : void 0;
}
function initSettings() {
  if (existsSync5(".authproberc.json")) die(".authproberc.json already exists; edit it, or delete it first");
  writeFileSync(".authproberc.json", JSON.stringify(INIT_TEMPLATE, null, 2) + "\n");
  process.stdout.write("authprobe: wrote .authproberc.json. Edit base-url, export the token (export AUTHPROBE_TOKEN=...), then run: node authprobe.mjs --i-have-authorization\n");
}
async function main() {
  const argv0 = process.argv.slice(2);
  if (argv0.includes("--init")) return initSettings();
  let extra = [];
  try {
    const st = settingsArgv(argv0, OPTIONS, process.env, rcFrom(argv0));
    extra = st.args;
    for (const n of st.notes) process.stderr.write(`authprobe: ${n}
`);
  } catch (e) {
    die(e.message);
  }
  const { values: v } = parseArgs({
    args: [...extra, ...argv0],
    options: OPTIONS
  });
  if (v.help) {
    process.stdout.write(HELP);
    return;
  }
  if (v.version) {
    process.stdout.write(VERSION + "\n");
    return;
  }
  let envCfg;
  if (v.env || v.config) {
    try {
      const { config } = loadConfig(v.config);
      if (v.env) envCfg = selectEnv(config, v.env);
    } catch (e) {
      die(e.message);
    }
  }
  const prod = isProduction(v.env, envCfg);
  if (envCfg) {
    v["base-url"] ??= envCfg.baseUrl;
    if (v["base-url"] && !v["allow-host"]) {
      try {
        v["allow-host"] = new URL(v["base-url"]).hostname;
      } catch {
      }
    }
    v.openapi ??= envCfg.openapi;
    v.public ??= envCfg.public?.join(",");
    v.restricted ??= envCfg.restricted?.join(",");
    v["expired-token-env"] ??= envCfg.expiredTokenEnv;
  }
  const localHost = (() => {
    try {
      return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(String(v["base-url"] ?? "")).hostname);
    } catch {
      return false;
    }
  })();
  const autoMutating = !prod && localHost && !v["no-mutating"] && !v["include-mutating"] && !v["core-only"];
  if (autoMutating) v["include-mutating"] = true;
  if (prod && v["include-mutating"]) die("refusing --include-mutating against a production environment (it would execute real operations with a real token)");
  const direct = ["client-secret", "low-priv-client-secret", "unlisted-client-secret", "other-user-client-secret", "password", "jwt-secret"].filter((k) => v[k]);
  if (direct.length) process.stderr.write(`authprobe: WARNING secret(s) passed on the command line (--${direct.join(", --")}) are visible in shell history and process lists. Prefer the matching *-env flags or a CI secret store.
`);
  const listOnly = !!v.list;
  if (!listOnly) {
    if (!v["base-url"]) die("--base-url is required (see --help)");
    if (!v["i-have-authorization"]) die("refusing to run without --i-have-authorization (only test systems you are permitted to test)");
    let host;
    try {
      host = new URL(v["base-url"]).hostname;
    } catch {
      die("invalid --base-url");
    }
    const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
    if (!local && v["allow-host"] !== host) die(`target host "${host}" is not local; confirm it with --allow-host ${host}`);
  }
  let baseUrlPath = "";
  try {
    baseUrlPath = new URL(v["base-url"] ?? "http://x").pathname;
  } catch {
  }
  let found = [];
  if (v.openapi) {
    try {
      found.push(...loadSpecFile(resolve2(v.openapi), v.openapi, null, baseUrlPath).endpoints);
    } catch (e) {
      die(`cannot read OpenAPI file: ${e.message}`);
    }
  }
  if (v.endpoints) {
    try {
      const text = readFileSync9(v.endpoints, "utf8");
      const src = parseRouteDump(text) ? ["dump"] : ["list"];
      found.push(...endpointsFromList(text).map((e) => ({ ...e, sources: src })));
    } catch (e) {
      die(`cannot read endpoints file: ${e.message}`);
    }
  }
  if (v["other-owned-resources"]) {
    try {
      found.push(...endpointsFromOtherOwned(readFileSync9(v["other-owned-resources"], "utf8")));
    } catch (e) {
      die(`cannot read other-owned-resources file: ${e.message}`);
    }
  }
  for (const gp of v["graphql-path"] ?? []) {
    const p = gp.startsWith("/") ? gp : `/${gp}`;
    found.push({ method: "POST", path: p, requestPath: p, public: false, scopes: [], graphql: true, sources: ["list"] });
  }
  if (v["owned-resources"]) {
    try {
      found.push(...endpointsFromOwned(readFileSync9(v["owned-resources"], "utf8")));
    } catch (e) {
      die(`cannot read owned-resources file: ${e.message}`);
    }
  }
  let discovery;
  if (!v["no-discover"] && (v.repo !== void 0 || !v.openapi && !v.endpoints)) {
    try {
      discovery = discoverEndpoints({
        root: v.repo ?? ".",
        exclude: v.exclude?.split(",").map((x) => x.trim()).filter(Boolean),
        includeTests: !!v["include-tests"],
        heuristic: !!v.heuristic,
        codeScan: !v["no-code-scan"],
        rulesFile: v.rules,
        baseUrlPath,
        prefix: v.prefix
      });
    } catch (e) {
      die(`cannot scan ${v.repo ?? "."}: ${e.message}`);
    }
    found.push(...discovery.endpoints);
  }
  let endpoints = mergeEndpoints(found);
  if (v.public) endpoints = markPublic(endpoints, v.public.split(",").map((s2) => s2.trim()).filter(Boolean));
  if (!v["no-auto-public"]) {
    const CLIENT_AUTH = /(^|\/)(oauth2?|connect|openid-connect)\/(token|introspect|revoke|par|device(\/code)?)\/?$/i;
    const auto = endpoints.filter((e) => !e.public && CLIENT_AUTH.test(e.path));
    if (auto.length) {
      endpoints = endpoints.map((e) => auto.includes(e) ? { ...e, public: true } : e);
      process.stderr.write(`authprobe: ${auto.map((e) => `${e.method} ${e.path}`).join(", ")} authenticate the client, not a bearer token, so they are treated as public (--no-auto-public to test them as protected)
`);
    }
  }
  if (v["test-body"] && !v.bodies) v.bodies = v["test-body"];
  if (v.bodies) {
    let map;
    try {
      map = JSON.parse(readFileSync9(v.bodies, "utf8"));
    } catch (e) {
      die(`cannot read --bodies file: ${e.message}`);
    }
    endpoints = endpoints.map((e) => {
      const hit = map[`${e.method} ${e.path}`];
      if (hit === void 0) return e;
      const o = hit;
      const explicit = o && typeof o === "object" && typeof o.contentType === "string" && "data" in o;
      return { ...e, requestBody: { contentType: explicit ? o.contentType : "application/json", data: typeof (explicit ? o.data : hit) === "string" ? String(explicit ? o.data : hit) : JSON.stringify(explicit ? o.data : hit) } };
    });
  }
  if (v.restricted) endpoints = markRestricted(endpoints, v.restricted.split(",").map((s2) => s2.trim()).filter(Boolean));
  if (discovery && !listOnly && discovery.bodies.unknown) process.stderr.write(`authprobe: ${discovery.bodies.unknown} body-carrying endpoint(s) have no known request model and will send {}: ${discovery.bodies.unknownEndpoints.slice(0, 3).join(", ")}${discovery.bodies.unknown > 3 ? ", ..." : ""} (use --bodies to supply them)
`);
  if (listOnly) {
    const cov = buildCoverage(endpoints, { results: [] }, discovery);
    for (const e of endpoints) {
      process.stdout.write(`${e.method.padEnd(7)} ${(e.path + (e.requiredQuery?.length ? `?${e.requiredQuery.join("&")}` : "")).padEnd(44)} ${(e.sources ?? []).join("+").padEnd(12)} ${e.confidence ?? ""}${e.relativeTo ? ` (relative to ${e.relativeTo})` : ""}  ${e.location ? `${e.location.file}:${e.location.line}` : ""}${e.requestBody ? `  [body: ${e.bodyFrom ?? e.requestBody.contentType}]` : ""}${e.public ? "  [public]" : e.restricted ? "  [privileged]" : ""}${e.authAnnotations?.length ? `  [auth: ${e.authAnnotations.map((a) => "@" + a).join(" ")}${e.roles?.length ? " " + e.roles.join(",") : ""}]` : ""}${e.requiredHeaders?.length ? `  [headers: ${e.requiredHeaders.join(",")}]` : ""}${e.consumes?.length ? `  [consumes: ${e.consumes.join(",")}]` : ""}
`);
    }
    if (discovery) {
      const b = discovery.bodies;
      if (b.fromSource + b.inferred + b.unknown) process.stdout.write(`
request bodies: ${b.fromSource} built from source models, ${b.inferred} inferred from handler code, ${b.unknown} unknown (will send {}; supply with --bodies): ${b.unknownEndpoints.slice(0, 5).join(", ")}${b.unknown > 5 ? ", ..." : ""}
`);
    }
    process.stdout.write(`
${cov.discovered} endpoints (${cov.bySource.both} spec+code, ${cov.bySource.specOnly} spec only, ${cov.bySource.codeOnly} code only, ${cov.relativeDuplicates} relative duplicates); ${cov.filesScanned} source files scanned; ${cov.specs.length} spec file(s)
`);
    if (cov.undocumented.length) process.stdout.write(`Undocumented (in code, not in any spec): ${cov.undocumented.length}
`);
    if (cov.lowConfidenceCandidates) process.stdout.write(`${cov.lowConfidenceCandidates} additional low-confidence candidates found; add --heuristic to include them
`);
    for (const h of cov.hints) process.stdout.write(`hint: ${h}
`);
    for (const w of cov.warnings) process.stdout.write(`warning: ${w}
`);
    process.exit(endpoints.length ? 0 : 2);
  }
  if (!endpoints.length) die(`no endpoints found${discovery?.warnings.length ? ": " + discovery.warnings.join("; ") : " (see --help for --repo/--openapi/--endpoints)"}`);
  const rate = Number(v.rate ?? (prod ? 2 : localHost ? 25 : 5));
  if (prod && rate > 5) die("refusing --rate above 5 requests/second against a production environment");
  const timeoutMs = Number(v.timeout ?? 1e4);
  if (!Number.isFinite(rate) || rate < 0) die(`invalid --rate "${v.rate}" (expected a number >= 0; 0 = unthrottled)`);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) die(`invalid --timeout "${v.timeout}" (expected milliseconds > 0)`);
  const credentials = {
    valid: v["token-env"] ? tokenFromEnv(v["token-env"]) : void 0,
    lowPrivilege: v["low-priv-token-env"] ? tokenFromEnv(v["low-priv-token-env"]) : void 0,
    expired: v["expired-token-env"] ? tokenFromEnv(v["expired-token-env"]) : void 0,
    otherUser: v["other-user-token-env"] ? tokenFromEnv(v["other-user-token-env"]) : void 0,
    unlistedApp: v["unlisted-token-env"] ? tokenFromEnv(v["unlisted-token-env"]) : void 0,
    wrongAudience: v["wrong-audience-token-env"] ? tokenFromEnv(v["wrong-audience-token-env"]) : void 0,
    wrongIssuer: v["wrong-issuer-token-env"] ? tokenFromEnv(v["wrong-issuer-token-env"]) : void 0,
    idToken: v["id-token-env"] ? tokenFromEnv(v["id-token-env"]) : void 0,
    refreshToken: v["refresh-token-env"] ? tokenFromEnv(v["refresh-token-env"]) : void 0,
    foreignEnv: v["other-env-token-env"] ? tokenFromEnv(v["other-env-token-env"]) : void 0,
    revoked: v["revoked-token-env"] ? tokenFromEnv(v["revoked-token-env"]) : void 0
  };
  if (v["jwt-public-key"]) {
    try {
      credentials.publicKey = readFileSync9(String(v["jwt-public-key"]), "utf8");
    } catch (e) {
      die(`cannot read --jwt-public-key: ${e.message}`);
    }
  }
  const burstSize = v["burst-size"] !== void 0 ? Number(v["burst-size"]) : prod ? 15 : 40;
  if (!Number.isInteger(burstSize) || burstSize < 10 || burstSize > 500) die(`invalid --burst-size "${v["burst-size"]}" (expected an integer from 10 to 500)`);
  const modules = [];
  const coreOnly = !!v["core-only"];
  const vv = v;
  const on = (flag, defaultOn = true) => !!vv["all-modules"] || !!vv[flag] || defaultOn && !coreOnly && !vv[`no-${flag}`];
  if (on("verb-fuzz")) modules.push("verb-fuzz");
  if (on("cors-test")) modules.push("cors");
  if (on("payload-test", false)) modules.push("payload");
  if (on("injection-test", false)) modules.push("injection");
  if (on("deep")) modules.push("deep");
  if (on("graphql") || v["graphql-path"]?.length) modules.push("graphql");
  if (prod && (modules.includes("payload") || modules.includes("injection"))) die("refusing --payload-test / --injection-test against a production environment (they send attack traffic and very large bodies)");
  let payloadSizeBytes;
  if (v["payload-size"]) {
    const m = /^(\d+(?:\.\d+)?)\s*(b|kb|mb)?$/i.exec(v["payload-size"].trim());
    if (!m) die(`invalid --payload-size "${v["payload-size"]}" (examples: 10MB, 512KB, 1048576)`);
    payloadSizeBytes = Math.round(Number(m[1]) * { b: 1, kb: 1024, mb: 1048576 }[(m[2] ?? "b").toLowerCase()]);
    if (payloadSizeBytes < 1 || payloadSizeBytes > 100 * 1048576) die("--payload-size must be between 1 byte and 100MB");
  }
  const extraHeaders = {};
  for (const h of v["header-env"] ?? []) {
    const i = h.indexOf("=");
    if (i < 1) die(`invalid --header-env "${h}" (expected NAME=ENVVAR)`);
    const val = process.env[h.slice(i + 1)];
    if (!val) die(`--header-env ${h}: environment variable ${h.slice(i + 1)} is not set`);
    extraHeaders[h.slice(0, i).trim()] = val;
  }
  for (const h of v["extra-headers"] ?? []) {
    const i = h.indexOf(":");
    if (i < 1) die(`invalid --extra-headers "${h}" (expected "Name: value")`);
    extraHeaders[h.slice(0, i).trim()] = h.slice(i + 1).trim();
  }
  const contentTypes = {};
  for (const part of (v["content-types"] ?? "").split(",").map((x) => x.trim()).filter(Boolean)) {
    const i = part.lastIndexOf("=");
    if (i < 1) die(`invalid --content-types entry "${part}" (expected "POST /path=application/xml", "POST=...", or "*=...")`);
    contentTypes[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  try {
    const tokenUrl = v["token-url"] ?? v["oauth-token-url"] ?? envCfg?.token?.url;
    const flagSpec = (id, secret, idEnv, secretEnv) => id || idEnv || v.username || v["oauth-username-env"] ? {
      url: tokenUrl,
      grant: v["oauth-grant"] ?? (v.username || v["oauth-username-env"] ? "password" : void 0),
      clientId: id,
      clientSecret: secret,
      clientIdEnv: idEnv,
      clientSecretEnv: secretEnv,
      username: v.username,
      password: v.password,
      usernameEnv: v["oauth-username-env"],
      passwordEnv: v["oauth-password-env"],
      scope: v["oauth-scope"],
      audience: v["oauth-audience"],
      clientAuth: v["oauth-client-auth"]
    } : void 0;
    const acquire = async (label, raw) => {
      const r = resolveToken(label, raw, tokenUrl);
      return r.token ?? (r.spec ? await fetchToken(r.spec) : void 0);
    };
    const inherit = (raw) => raw && { scope: envCfg?.token?.scope, audience: envCfg?.token?.audience, clientAuth: envCfg?.token?.clientAuth, ...raw };
    credentials.valid ??= await acquire("valid token", flagSpec(v["client-id"], v["client-secret"], v["oauth-client-id-env"], v["oauth-client-secret-env"]) ?? envCfg?.token);
    credentials.lowPrivilege ??= await acquire("low-privilege token", flagSpec(v["low-priv-client-id"], v["low-priv-client-secret"], v["low-priv-client-id-env"], v["low-priv-client-secret-env"]) ?? inherit(envCfg?.lowPrivToken));
    credentials.unlistedApp ??= await acquire("non-allow-listed client token", flagSpec(v["unlisted-client-id"], v["unlisted-client-secret"], v["unlisted-client-id-env"], v["unlisted-client-secret-env"]) ?? inherit(envCfg?.unlistedToken));
    credentials.otherUser ??= await acquire("other-user token", flagSpec(v["other-user-client-id"], v["other-user-client-secret"], v["other-user-client-id-env"], v["other-user-client-secret-env"]) ?? inherit(envCfg?.otherUserToken));
    if (v["jwt-secret-env"] || v["jwt-secret"]) {
      const secret = v["jwt-secret"] ?? tokenFromEnv(v["jwt-secret-env"]);
      if (!secret) die(`--jwt-secret-env ${v["jwt-secret-env"]} is empty`);
      let claims = {};
      if (v["jwt-claims"]) {
        try {
          const raw = v["jwt-claims"].trim();
          claims = JSON.parse(raw.startsWith("{") ? raw : readFileSync9(raw, "utf8"));
        } catch (e) {
          die(`invalid --jwt-claims: ${e.message}`);
        }
      }
      if (v["jwt-client-id"] && !("client_id" in claims) && !("azp" in claims)) claims = { ...claims, client_id: v["jwt-client-id"] };
      if (!credentials.valid) credentials.valid = mintHs256(claims, secret);
      const base = decodeJwt(credentials.valid)?.payload ?? claims;
      credentials.unregisteredJwt = unregisteredAppJwt(base, secret, v["unlisted-jwt-client-id"]);
      credentials.signingSecret = secret;
    }
    if (!credentials.valid && v["token-cmd"]) credentials.valid = await tokenFromCommand(splitCommand(v["token-cmd"]));
  } catch (e) {
    die(`could not obtain token: ${e.message}`);
  }
  if ((v["jwks-url"] || v["jwks-file"]) && !credentials.publicKey) {
    try {
      const doc = v["jwks-file"] ? readFileSync9(String(v["jwks-file"]), "utf8") : await fetchJwks(String(v["jwks-url"]));
      const kid = credentials.valid ? decodeJwt(credentials.valid)?.header?.kid : void 0;
      const k = pemFromJwks(doc, kid);
      credentials.publicKey = k.pem;
      process.stderr.write(`authprobe: issuer public key loaded from JWKS (${k.kty}${k.kid ? `, kid ${k.kid}` : ""}); algorithm-confusion probes enabled
`);
    } catch (e) {
      die(`cannot use JWKS: ${e.message}`);
    }
  }
  let roles;
  const roleCmds = /* @__PURE__ */ new Map();
  const mintedSecrets = [];
  if (v.roles) {
    try {
      roles = [];
      for (const r of parseRolesFile(readFileSync9(String(v.roles), "utf8"))) {
        let token = r.tokenEnv ? tokenFromEnv(r.tokenEnv) : void 0;
        if (!token && r.tokenCmd) token = await tokenFromCommand(splitCommand(r.tokenCmd));
        if (!token) throw new Error(`role "${r.name}": ${r.tokenEnv ? `environment variable ${r.tokenEnv} is not set or empty` : "its token command printed nothing"}`);
        roles.push({ name: r.name, token, allow: r.allow, deny: r.deny, ...r.ids ? { ids: r.ids } : {}, ...r.samples ? { samples: r.samples } : {} });
        if (r.tokenCmd) roleCmds.set(r.name, r.tokenCmd);
      }
      process.stderr.write(`authprobe: role matrix enabled (${roles.map((r) => r.name).join(", ")})
`);
    } catch (e) {
      die(`--roles: ${e.message}`);
    }
  }
  {
    const now = Date.now() / 1e3;
    const rough = Math.round(endpoints.length * 45 / Math.max(rate, 0.5));
    const named = [["the main token", credentials.valid, !!v["token-cmd"]], ["the other-user token", credentials.otherUser, false], ...(roles ?? []).map((r) => [`role "${r.name}"`, r.token, roleCmds.has(r.name)])];
    for (const [who, tok] of named) {
      const exp = tok ? decodeJwt(tok)?.payload?.exp : void 0;
      if (typeof exp !== "number") continue;
      if (exp <= now) die(`${who} expired ${Math.round((now - exp) / 60)} minute(s) ago: every request would be answered 401. Get a fresh token (with --token-cmd or a role tokenCmd authprobe fetches one itself at the start)`);
      if (exp - now < rough) process.stderr.write(`authprobe: warning: ${who} expires in ${Math.round((exp - now) / 60)} minute(s); this run may take about ${Math.max(1, Math.round(rough / 60))}. Use a longer-lived token, a higher --rate or --core-only so the run finishes first
`);
    }
  }
  if (credentials.valid) process.stderr.write(`authprobe: tokens ready (valid${credentials.lowPrivilege ? ", low-privilege" : ""}${credentials.unlistedApp ? ", non-allow-listed client" : ""}${credentials.otherUser ? ", other-user" : ""}${credentials.expired ? ", expired" : ""})${v.env ? ` for environment "${v.env}"` : ""}
`);
  if (v["include-mutating"]) {
    const w = endpoints.filter((e) => !e.relativeTo && !["GET", "HEAD", "OPTIONS"].includes(e.method));
    const n = (m) => w.filter((e) => m.includes(e.method)).length;
    process.stderr.write(`authprobe: pre-flight: ${w.length} write endpoint(s) will receive real authenticated requests (${n(["POST"])} POST, ${n(["PUT", "PATCH"])} PUT/PATCH, ${n(["DELETE"])} DELETE) and may change or delete data${w.length ? " (list them first with --list)" : ""}. Stop now (Ctrl+C) if this is not a disposable environment; --no-mutating turns writes off.
`);
  }
  if (autoMutating) process.stderr.write("authprobe: mutating methods are tested because the target is local (use --no-mutating to turn this off)\n");
  else if (v["include-mutating"]) process.stderr.write("authprobe: WARNING --include-mutating sends real authenticated requests (baseline) to mutating endpoints. Use disposable staging data only.\n");
  let csrf;
  if (!v["no-csrf"]) {
    try {
      const res = await fetch(String(v["base-url"]).replace(/\/$/, "") + String(v["csrf-url"] ?? "/"), { redirect: "manual", signal: AbortSignal.timeout(Math.min(timeoutMs, 8e3)), headers: { "user-agent": `authprobe/${VERSION}` } });
      const jar = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
      for (const line of jar) {
        const [pair] = line.split(";");
        const eq = pair.indexOf("=");
        if (eq < 1) continue;
        const name = pair.slice(0, eq).trim(), value = pair.slice(eq + 1).trim();
        if (v["csrf-cookie"] ? name === v["csrf-cookie"] : /csrf|xsrf/i.test(name)) {
          csrf = { cookie: name, value, header: String(v["csrf-header"] ?? csrfHeaderFor(name)) };
          break;
        }
      }
      if (csrf) process.stderr.write(`authprobe: CSRF cookie "${csrf.cookie}" found; it is sent with state-changing requests (header ${csrf.header}) so they reach the authentication layer
`);
      else if (v["csrf-cookie"]) process.stderr.write(`authprobe: warning: no cookie named "${v["csrf-cookie"]}" was set by GET ${v["csrf-url"] ?? "/"}; continuing without CSRF handling
`);
    } catch {
    }
  }
  const endpointTimeouts = v["endpoint-timeout"] ? String(v["endpoint-timeout"]).split(",").map((x) => x.trim()).filter(Boolean).map((x) => {
    const i = x.lastIndexOf("=");
    const ms = Number(x.slice(i + 1));
    if (i < 1 || !Number.isFinite(ms) || ms <= 0) die(`invalid --endpoint-timeout entry "${x}" (expected rule=milliseconds)`);
    return { rule: x.slice(0, i).trim(), ms };
  }) : void 0;
  const lifecycle = { secrets: mintedSecrets };
  if (v.logout) lifecycle.logout = String(v.logout);
  if (v["enum-timing-tries"]) lifecycle.timingTries = Math.max(1, parseInt(String(v["enum-timing-tries"]), 10) || 3);
  const tokenEndpoint = v["refresh-url"] ?? v["token-url"] ?? v["oauth-token-url"];
  if (v["refresh-token-cmd"]) {
    lifecycle.refreshTokenCmd = splitCommand(String(v["refresh-token-cmd"]));
    if (tokenEndpoint) lifecycle.refreshUrl = tokenEndpoint;
    if (v["client-id"]) lifecycle.clientId = String(v["client-id"]);
  }
  if (v["login-url"] && v["login-user"]) {
    const [uf, pf] = String(v["login-fields"] ?? "username,password").split(",").map((x) => x.trim());
    lifecycle.login = { url: String(v["login-url"]), user: String(v["login-user"]), userField: uf || "username", passwordField: pf || "password", form: !!v["login-form"] };
  }
  if (v["oauth-authorize-url"] || v["oauth-code-cmd"]) {
    if (!v["oauth-client-id"] || !v["oauth-redirect-uri"]) die("the OAuth checks need --oauth-client-id and --oauth-redirect-uri (the registered values)");
    lifecycle.oauth = { authorizeUrl: String(v["oauth-authorize-url"] ?? ""), clientId: String(v["oauth-client-id"]), redirectUri: String(v["oauth-redirect-uri"]), ...tokenEndpoint ? { tokenUrl: tokenEndpoint } : {}, ...v["oauth-code-cmd"] ? { codeCmd: splitCommand(String(v["oauth-code-cmd"])) } : {}, ...v["oauth-code-verifier"] ? { verifier: String(v["oauth-code-verifier"]) } : {}, ...v["oauth-use-token"] ? { useToken: true } : {} };
  }
  let flows;
  if (v.flows) {
    try {
      flows = parseFlows(readFileSync9(String(v.flows), "utf8"));
    } catch (e) {
      die(`--flows: ${e.message}`);
    }
  }
  let baselineReport;
  if (v["fail-on-new"] && !v.baseline) die("--fail-on-new needs --baseline <report.json>");
  if (v.baseline) {
    try {
      baselineReport = parseBaseline(readFileSync9(String(v.baseline), "utf8"));
    } catch (e) {
      die(`--baseline: ${e.message}`);
    }
  }
  const runId = `ap-${randomBytes3(4).toString("hex")}`;
  const knownHosts = (() => {
    const hs = /* @__PURE__ */ new Set();
    const add = (u) => {
      try {
        if (u) hs.add(new URL(/^https?:/i.test(String(u)) ? String(u) : `https://${u}`).hostname);
      } catch {
      }
    };
    add(v["allow-host"]);
    add(v["token-url"]);
    add(v["oauth-token-url"]);
    add(v["oauth-authorize-url"]);
    for (const t of [credentials.valid, credentials.otherUser]) {
      const iss = t ? decodeJwt(t)?.payload?.iss : void 0;
      add(iss);
    }
    return [...hs];
  })();
  const report = await run2({
    ...v["deny-status"] || v["allow-redirects"] ? { roleRules: { ...v["deny-status"] ? { denyStatus: String(v["deny-status"]).split(",").map((x) => parseInt(x, 10)).filter((n) => n >= 300 && n < 600) } : {}, ...v["allow-redirects"] ? { allowRedirects: true } : {} } } : {},
    runId,
    knownHosts,
    baseUrl: v["base-url"],
    endpoints,
    credentials,
    rateLimitPerSec: rate,
    timeoutMs,
    ...csrf ? { csrf } : {},
    ...endpointTimeouts ? { endpointTimeouts } : {},
    includeMutating: !!v["include-mutating"],
    includeReset: !!v["include-reset"],
    accept400: !!v["accept-400"],
    scenarios: v.scenarios?.split(",").map((s2) => s2.trim()),
    modules,
    burstSize,
    payloadSizeBytes,
    extraHeaders,
    ...v["session-cookie"] ? { sessionCookie: String(v["session-cookie"]) } : {},
    autoHeaders: !v["no-auto-headers"],
    contentTypes,
    retryOn415: !v["no-retry-on-415"],
    autoCorrectBodies: !v["no-auto-correct"],
    ...roles ? { roles } : {},
    lifecycle,
    ...flows ? { flows } : {},
    ...v["session-ending"] ? { sessionEnding: String(v["session-ending"]).split(",").map((x) => x.trim()).filter(Boolean) } : {},
    refreshToken: async (who) => {
      const cmd = who === "valid" ? v["token-cmd"] : roleCmds.get(who);
      const t = cmd ? await tokenFromCommand(splitCommand(cmd)) : void 0;
      if (t) mintedSecrets.push(t);
      return t;
    }
  });
  annotateResults(report, endpoints);
  report.triage = groupFindings(report);
  if (baselineReport) report.diff = diffReports(report, baselineReport);
  report.coverage = buildCoverage(endpoints, report, discovery);
  const out = v.out ?? "authprobe-report";
  mkdirSync(out, { recursive: true });
  writeFileSync(join3(out, "endpoints.json"), redactSecrets(JSON.stringify(endpoints.map((e) => ({ method: e.method, path: e.path, sources: e.sources, confidence: e.confidence, relativeTo: e.relativeTo, location: e.location, public: e.public })), null, 2), [...secretsOf(credentials, roles, extraHeaders), ...mintedSecrets]));
  const fmts = (v.format ?? "json,html").split(",").map((s2) => s2.trim());
  if (v["export-review-packet"] && !fmts.includes("packet")) fmts.push("packet");
  const writers = {
    json: ["report.json", toJson],
    packet: ["review-packet.md", toPacket],
    html: ["report.html", toHtml],
    sarif: ["report.sarif", toSarif],
    junit: ["junit.xml", toJunit]
  };
  for (const f of fmts) {
    const w = writers[f];
    if (!w) die(`unknown format "${f}"`);
    writeFileSync(join3(out, w[0]), redactSecrets(w[1](report), [...secretsOf(credentials, roles, extraHeaders), ...mintedSecrets]));
  }
  const s = report.summary;
  process.stdout.write(`authprobe: ${s.total} checks - ${s.pass} pass, ${s.fail} fail, ${s.skip} skip, ${s.error} error. Reports in ${out}/
`);
  if (report.guardCheck?.contradictions.length) process.stderr.write(`authprobe: ${report.guardCheck.contradictions.length} route(s) declare a guard in code but answered 2xx without credentials: ${report.guardCheck.contradictions.slice(0, 5).map((x) => x.endpoint).join(", ")}${report.guardCheck.contradictions.length > 5 ? ", ..." : ""} (see "Source versus service" in the report)
`);
  if (report.csrfBlocked) process.stderr.write(`authprobe: warning: ${report.csrfBlocked} write probe(s) were answered 403 by CSRF protection before authentication was evaluated. Use --csrf-cookie <name> (and --csrf-url if the cookie is set elsewhere) so they reach the auth layer.
`);
  if (report.summary.skip > 0) {
    const sk = skipReasons(report).slice(0, 3);
    process.stderr.write(`authprobe: ${report.summary.skip} skipped (not a pass). Main reasons: ${sk.map((x) => `${x.scenarioId} x${x.count}: ${x.reason}`).join(" | ")}. Full list: --export-review-packet
`);
  }
  if (report.created?.length) process.stderr.write(`authprobe: run ${runId} created ${report.created.length} record(s) via POST (ids in report.json "created"); every request carried X-Authprobe-Run: ${runId}
`);
  if (report.rateLimited) process.stderr.write(`authprobe: warning: ${report.rateLimited} probe(s) were still answered 429 after waiting and are reported as SKIP (not as failures). Lower --rate, or raise the target's limit for this run.
`);
  process.stdout.write(coverageLine(report.coverage) + "\n");
  process.stdout.write(inventoryLine(report.coverage) + "\n");
  if (report.triage && report.triage.groups.length) process.stdout.write(`Triage: ${report.triage.findings} finding(s); ${report.triage.grouped} of them fall into ${report.triage.groups.length} group(s) with a shared pattern (see "Findings grouped by likely cause" in the report)
`);
  if (report.diff) {
    const d = report.diff;
    process.stdout.write(`Since baseline (${d.baseline.startedAt.slice(0, 10)}, authprobe ${d.baseline.version}): ${d.new.length} new, ${d.fixed.length} fixed, ${d.persisting} still failing${d.notRetested.length ? `, ${d.notRetested.length} not retested` : ""}
`);
    if (d.targetChanged) process.stderr.write(`authprobe: warning: the baseline was recorded against ${d.baseline.target}, this run targets ${report.target}
`);
  }
  if (report.roleMatrix) {
    const m = report.roleMatrix;
    const t = m.summary;
    process.stdout.write(`Role matrix: ${m.roles.length} role(s) x ${m.rows.length} endpoint(s): ${t.escalations} escalation(s), ${t.blocked} refused where the policy allows, ${t.unclear} unclear, ${t.matches} as declared. Not included: ${m.skipped.public} public, ${m.skipped.mutating} mutating (use --include-mutating), ${m.skipped.relative} relative duplicates, ${m.skipped.reset} data-reset routes${m.skipped.resetRoutes?.length ? ` (${m.skipped.resetRoutes.join(", ")}; add --include-reset to probe them)` : ""}
`);
    for (const w of m.warnings) process.stderr.write(`authprobe: warning: ${w}
`);
  }
  if (report.leaks?.length) {
    const by = /* @__PURE__ */ new Map();
    for (const l of report.leaks) by.set(l.category, (by.get(l.category) ?? 0) + 1);
    process.stdout.write(`authprobe: SENSITIVE INFORMATION in responses: ${[...by.entries()].map(([k, n]) => `${k} x${n}`).join(", ")} (see "Sensitive information exposed" in the report)
`);
  }
  if (report.coverage.undocumented.length) process.stdout.write(`authprobe: ${report.coverage.undocumented.length} endpoint(s) exist in code but in no spec (see report)
`);
  for (const w of report.coverage.warnings) process.stderr.write(`authprobe: warning: ${w}
`);
  const level = (v["fail-on"] ?? "any").replace("fail", "any");
  const order = ["low", "medium", "high", "critical"];
  if (level !== "any" && level !== "never" && !order.includes(level)) die(`invalid --fail-on "${level}"`);
  const atLevel = (sev) => level === "any" || order.includes(level) && order.indexOf(sev ?? "low") >= order.indexOf(level);
  const breach = v["fail-on-new"] && report.diff ? report.diff.new.some((x) => atLevel(x.severity)) : report.results.some((x) => x.status === "FAIL" && atLevel(x.severity));
  if (level !== "never") {
    const gate = !!v["fail-undocumented"] && report.coverage.undocumented.length > 0;
    if (gate) process.stderr.write("authprobe: undocumented endpoints found (--fail-undocumented)\n");
    if (breach || gate) process.exit(1);
    const executed2 = s.pass + s.fail;
    if (!v["allow-incomplete"] && (executed2 === 0 || s.error > 0)) {
      process.stderr.write(`authprobe: run incomplete - ${executed2 === 0 ? "no check could be executed" : `${s.error} check(s) errored`}; refusing to report success (see report; override with --allow-incomplete)
`);
      process.exit(2);
    }
  }
  process.exit(0);
}
main().catch((e) => die(e.message));
function splitCommand(cmd) {
  const out = [];
  let cur = "";
  let q = null;
  let has = false;
  for (const ch of cmd) {
    if (q) {
      if (ch === q) q = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      q = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (cur || has) {
        out.push(cur);
        cur = "";
        has = false;
      }
    } else cur += ch;
  }
  if (q) die("unterminated quote in --token-cmd");
  if (cur || has) out.push(cur);
  return out;
}
function csrfHeaderFor(cookie) {
  if (/^csrftoken$/i.test(cookie)) return "X-CSRFToken";
  if (/xsrf/i.test(cookie)) return "X-XSRF-TOKEN";
  return "X-CSRF-Token";
}
export {
  splitCommand
};
