(function () {
'use strict';
if (typeof Element !== 'undefined' && !Element.prototype.closest) {  Element.prototype.closest = function (s) {    var el = this;    while (el && el.nodeType === 1) { if (el.matches ? el.matches(s) : (el.msMatchesSelector ? el.msMatchesSelector(s) : false)) return el; el = el.parentElement || el.parentNode; }    return null;  };}if (typeof window !== 'undefined' && !window.requestAnimationFrame) {  window.requestAnimationFrame = window.webkitRequestAnimationFrame || function (cb) { return setTimeout(cb, 16); };}


  (function () {
    function def(target, name, value) {
      if (target[name]) return;
      try { Object.defineProperty(target, name, { value: value, enumerable: false, configurable: true, writable: true }); } catch (e) { try { target[name] = value; } catch (e2) {} }
    }
    def(Array.prototype, 'find', function (fn) {
      if (typeof fn !== 'function') throw new TypeError(fn + ' is not a function');
      for (var i = 0; i < this.length; i++) if (fn.call(this, this[i], i, this)) return this[i];
      return undefined;
    });
    def(Array.prototype, 'findIndex', function (fn) {
      if (typeof fn !== 'function') throw new TypeError(fn + ' is not a function');
      for (var i = 0; i < this.length; i++) if (fn.call(this, this[i], i, this)) return i;
      return -1;
    });
    def(Array.prototype, 'includes', function (v) { return this.indexOf(v) !== -1; });
    def(String.prototype, 'includes', function (v) { return this.indexOf(String(v)) !== -1; });
    def(String.prototype, 'startsWith', function (v) { return this.indexOf(String(v)) === 0; });
    def(String.prototype, 'endsWith', function (v) { var s = String(v); return this.slice(-s.length) === s; });
    def(Array, 'from', function (src) { return Array.prototype.slice.call(src || []); });
    def(Object, 'assign', function (t) {
      if (t == null) throw new TypeError('Cannot convert undefined or null to object');
      for (var i = 1; i < arguments.length; i++) {
        var src = arguments[i];
        if (src) for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) t[k] = src[k];
      }
      return t;
    });
    def(Object, 'values', function (o) { return Object.keys(o).map(function (k) { return o[k]; }); });
    if (typeof NodeList !== 'undefined' && NodeList.prototype && !NodeList.prototype.forEach) {
      NodeList.prototype.forEach = Array.prototype.forEach;
    }
    if (typeof Promise === 'undefined') {
      var PENDING = 0, FULFILLED = 1, REJECTED = 2;
      function microtask(fn) {
        if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
          var n = document.createElement('div'), q = 0, ob = null;
          ob = new MutationObserver(function () { if (q) { q = 0; try { ob.disconnect(); } catch (e) {} fn(); } });
          ob.observe(n, { attributes: true });
          return function () { if (!q) { q = 1; n.setAttribute('data-t', '1'); } };
        }
        return function () { setTimeout(fn, 0); };
      }
      function isThenable(x) { return !!x && (typeof x === 'function' || typeof x === 'object') && typeof x.then === 'function'; }
      function runHandlers(p) {
        while (p._handlers.length) {
          var h = p._handlers.shift();
          try {
            var fn = p._state === FULFILLED ? h.onFulfilled : h.onRejected;
            if (typeof fn !== 'function') {
              if (p._state === FULFILLED) h.resolve(p._value); else h.reject(p._value);
            } else {
              var x = fn(p._value);
              if (isThenable(x)) x.then(h.resolve, h.reject); else h.resolve(x);
            }
          } catch (e) { h.reject(e); }
        }
      }
      function Promise(executor) {
        if (!(this instanceof Promise)) throw new TypeError('Promise must be called with new');
        var self = this;
        self._state = PENDING;
        self._handlers = [];
        self._value = undefined;
        function settle(state, val) {
          if (self._state !== PENDING) return;
          if (state === FULFILLED) {
            if (val === self) return reject(new TypeError('Chaining cycle detected'));
            if (isThenable(val)) {
              try { val.then(function (v2) { settle(FULFILLED, v2); }, function (e2) { settle(REJECTED, e2); }); } catch (e3) { settle(REJECTED, e3); }
              return;
            }
          }
          self._state = state;
          self._value = val;
          microtask(function () { runHandlers(self); });
        }
        function resolve(v) { try { settle(FULFILLED, v); } catch (e) { settle(REJECTED, e); } }
        function reject(e) { settle(REJECTED, e); }
        try { executor(resolve, reject); } catch (e) { reject(e); }
      }
      Promise.prototype.then = function (onFulfilled, onRejected) {
        var self = this;
        return new Promise(function (resolve, reject) {
          self._handlers.push({ onFulfilled: onFulfilled, onRejected: onRejected, resolve: resolve, reject: reject });
          if (self._state !== PENDING) microtask(function () { runHandlers(self); });
        });
      };
      Promise.prototype['catch'] = function (onRejected) { return this.then(null, onRejected); };
      Promise.prototype['finally'] = function (cb) {
        return this.then(function (v) { try { return Promise.resolve(cb()).then(function () { return v; }); } catch (e2) { return Promise.reject(e2); } },
                        function (e) { try { return Promise.resolve(cb()).then(function () { throw e; }); } catch (e2) { return Promise.reject(e2); } });
      };
      Promise.resolve = function (v) { return isThenable(v) ? v : new Promise(function (res) { res(v); }); };
      Promise.reject = function (e) { return new Promise(function (_, rej) { rej(e); }); };
      Promise.all = function (list) {
        return new Promise(function (resolve, reject) {
          var items = Array.prototype.slice.call(list || []);
          if (!items.length) return resolve([]);
          var out = new Array(items.length), left = items.length;
          items.forEach(function (item, i) {
            Promise.resolve(item).then(function (v) {
              out[i] = v;
              if (--left === 0) resolve(out);
            }, reject);
          });
        });
      };
      Promise.race = function (list) {
        return new Promise(function (resolve, reject) {
          Array.prototype.slice.call(list || []).forEach(function (item) {
            Promise.resolve(item).then(resolve, reject);
          });
        });
      };
      window.Promise = Promise;
    }
    if (!Promise.prototype['finally']) {
      def(Promise.prototype, 'finally', function (cb) {
        var P = this.constructor || Promise;
        return this.then(function (v) { try { return P.resolve(cb()).then(function () { return v; }); } catch (e2) { return Promise.reject(e2); } },
                        function (e) { try { return P.resolve(cb()).then(function () { throw e; }); } catch (e2) { return Promise.reject(e2); } });
      });
    }
  })();
  function _classCallCheck(instance, Constructor) {
    if (!(instance instanceof Constructor)) {
      throw new TypeError("Cannot call a class as a function");
    }
  }

  function _defineProperties(target, props) {
    for (var i = 0; i < props.length; i++) {
      var descriptor = props[i];
      descriptor.enumerable = descriptor.enumerable || false;
      descriptor.configurable = true;
      if ("value" in descriptor) descriptor.writable = true;
      Object.defineProperty(target, descriptor.key, descriptor);
    }
  }

  function _createClass(Constructor, protoProps, staticProps) {
    if (protoProps) _defineProperties(Constructor.prototype, protoProps);
    if (staticProps) _defineProperties(Constructor, staticProps);
    return Constructor;
  }

  function _defineProperty(obj, key, value) {
    if (key in obj) {
      var wasEnum = false;
      try { wasEnum = Object.getOwnPropertyDescriptor(obj, key).enumerable; } catch (e) {}
      Object.defineProperty(obj, key, {
        value: value,
        enumerable: wasEnum,
        configurable: true,
        writable: true
      });
    } else {
      obj[key] = value;
    }
    return obj;
  }

  var Compat = {
    account: function account() {
      try {
        var a = Lampa.Storage.get('account', '{}');
        if (a && typeof a === 'object') return a;
        if (typeof a === 'string') {
          try { a = JSON.parse(a); } catch (e) { a = {}; }
          if (a && typeof a === 'object') return a;
        }
      } catch (e) {}
      return {};
    },
    array: function array(key) {
      try {
        var v = Lampa.Storage.get(key, '[]');
        if (Array.isArray(v)) return v;
        if (typeof v === 'string' && v) {
          try { v = JSON.parse(v); } catch (e) { return []; }
          if (Array.isArray(v)) return v;
        }
      } catch (e) {}
      return [];
    },
    object: function object(key) {
      try {
        var v = Lampa.Storage.get(key, '{}');
        if (v && typeof v === 'object') return v;
        if (typeof v === 'string' && v) {
          try { v = JSON.parse(v); } catch (e) { return {}; }
          if (v && typeof v === 'object') return v;
        }
      } catch (e) {}
      return {};
    },
    iptvEnabled: function iptvEnabled() {
      return !(window.lampa_settings && window.lampa_settings.iptv === false);
    },
    logged: function logged() {
      try {
        if (Lampa.Account && typeof Lampa.Account.logged === 'function') return Lampa.Account.logged();
      } catch (e) {}
      return true;
    },
    premium: function premium() {
      try {
        if (Lampa.Account && typeof Lampa.Account.hasPremium === 'function') return Lampa.Account.hasPremium();
      } catch (e) {}
      return false;
    },
    showPremium: function showPremium() {
      try {
        if (Lampa.Account && typeof Lampa.Account.showCubPremium === 'function') Lampa.Account.showCubPremium();
      } catch (e) {}
    },
    set: function set(key, value) {
      try { Lampa.Storage.set(key, value); } catch (e) {}
    },
    noty: function noty(message) {
      try {
        if (Lampa.Noty && typeof Lampa.Noty.show === 'function') Lampa.Noty.show(message);
        else console.log('IPTV:', message);
      } catch (e) { console.log('IPTV:', message); }
    },
    field: function field(key, def) {
      try {
        if (Lampa.Storage && typeof Lampa.Storage.field === 'function') {
          var f = Lampa.Storage.field(key, def);
          if (f !== undefined) return f;
        }
      } catch (e) {}
      try {
        var v = Lampa.Storage.get(key, def);
        return v === undefined ? def : v;
      } catch (e) { return def; }
    },
    isTV: function isTV() {
      try {
        if (Lampa.Platform) {
          if (typeof Lampa.Platform.screen === 'function' && Lampa.Platform.screen() === 'tv') return true;
          if (typeof Lampa.Platform.is === 'function' && Lampa.Platform.is('tv')) return true;
        }
      } catch (e) {}
      return /Tizen|Web0S|WebOS|SMART-TV|SmartTV|Android ?TV|Apple ?TV|CrKey|HbbTV|NETTV|VESTEL/i.test(navigator.userAgent || '');
    },
    ver: function ver() {
      try {
        return Lampa.Manifest && Lampa.Manifest.app_digital ? Lampa.Manifest.app_digital : 0;
      } catch (e) { return 0; }
    },
    parental: function parental(success, fail) {
      try {
        if (Lampa.ParentalControl && typeof Lampa.ParentalControl.query === 'function') return Lampa.ParentalControl.query(success, fail);
      } catch (e) {}
      if (typeof success === 'function') success();
    },
    redrawIPTV: function redrawIPTV() {
      try {
        if (Lampa.PlayerIPTV && typeof Lampa.PlayerIPTV.redrawChannel === 'function') Lampa.PlayerIPTV.redrawChannel();
      } catch (e) {}
    },
    storageCache: function storageCache(key, max, empty) {
      try {
        if (Lampa.Storage && typeof Lampa.Storage.cache === 'function') return Lampa.Storage.cache(key, max, empty);
      } catch (e) {}
      try {
        var arr = Lampa.Storage.get(key, empty);
        if (!Array.isArray(arr)) arr = (empty || []).slice();
        if (max && arr.length > max) arr = arr.slice(-max);
        return arr;
      } catch (e2) { return empty || []; }
    },
    storageAdd: function storageAdd(key, value) {
      try {
        if (Lampa.Storage && typeof Lampa.Storage.add === 'function') return Lampa.Storage.add(key, value);
      } catch (e) {}
      try {
        var list = Compat.array(key);
        var uniq = true;
        for (var i = 0; i < list.length; i++) {
          if (list[i] === value) { uniq = false; break; }
        }
        if (uniq) list.push(value);
        Compat.set(key, list);
      } catch (e2) {}
    }
  };
  Object.assign(Compat, {
    emptyView: function emptyView(params) {
      if (typeof Lampa.Empty === 'function') {
        try { return new Lampa.Empty(params); } catch (e) {}
      }
      var shim = {
        destroy: function destroy() {}
      };
      shim.render = function render() {
        return $('<div class="iptv-fallback-empty"></div>').html(params && params.descr ? params.descr : '');
      };
      return shim;
    },
    paramsSelect: function paramsSelect(name, values, def) {
      try {
        if (Lampa.Params && typeof Lampa.Params.select === 'function') return Lampa.Params.select(name, values, def);
      } catch (e) {}
      return '';
    },
    paramsTrigger: function paramsTrigger(name, def) {
      try {
        if (Lampa.Params && typeof Lampa.Params.trigger === 'function') return Lampa.Params.trigger(name, def);
      } catch (e) {}
      return '';
    },
    paramsInput: function paramsInput(name, def) {
      try {
        if (Lampa.Params && typeof Lampa.Params.input === 'function') return Lampa.Params.input(name, def);
      } catch (e) {}
      return this.paramsSelect(name, [], def);
    },
    layerVisible: function layerVisible(html) {
      try {
        if (Lampa.Layer && typeof Lampa.Layer.visible === 'function') return Lampa.Layer.visible(html);
      } catch (e) {}
    },
    layerUpdate: function layerUpdate(html) {
      try {
        if (Lampa.Layer && typeof Lampa.Layer.update === 'function') return Lampa.Layer.update(html);
      } catch (e) {}
    },
    applyEnv: function applyEnv(retry) {
      if (!document.body) {
        retry = (retry || 0) + 1;
        if (retry > 50) return;
        return setTimeout(function () { try { Compat.applyEnv(retry); } catch (e) {} }, 100);
      }
      var tv = Compat.isTV();
      if (tv) document.body.classList.add('iptv-tv');
      var hoverable = window.matchMedia ? window.matchMedia('(hover: hover)').matches : true;
      if (!hoverable || tv) document.body.classList.add('iptv-no-hover');
    },
    runas: function runas(value) {
      try {
        if (Lampa.Player && typeof Lampa.Player.runas === 'function') return Lampa.Player.runas(value);
      } catch (e) {}
    },
    playerIPTV: function playerIPTV(data) {
      try {
        if (Lampa.Player && typeof Lampa.Player.iptv === 'function') return Lampa.Player.iptv(data);
      } catch (e) {}
    },
    controllerOwn: function controllerOwn(component) {
      try {
        if (Lampa.Controller && typeof Lampa.Controller.own === 'function') return Lampa.Controller.own(component);
      } catch (e) {}
      return false;
    },
    background: function background(url) {
      try {
        if (Lampa.Background && typeof Lampa.Background.immediately === 'function') return Lampa.Background.immediately(url);
        if (Lampa.Background && typeof Lampa.Background.image === 'function') return Lampa.Background.image(url);
      } catch (e) {}
    },
    endless: function endless(callback) {
      try {
        if (Lampa.Endless && typeof Lampa.Endless === 'function') return new Lampa.Endless(callback);
      } catch (e) {}
      var html = document.createElement('div');
      return {
        render: function render() { return html; },
        to: function to() {},
        move: function move() {},
        destroy: function destroy() {}
      };
    }
  });
  try { Compat.applyEnv(); } catch (e) {}

  var Utils = function () {
    function Utils() {
      _classCallCheck(this, Utils);
    }

    _createClass(Utils, null, [{
      key: "clear",
      value: function clear(str) {
        str = String(str === undefined || str === null ? '' : str);
        return str.replace(/\&quot;/g, '"').replace(/\&#039;/g, "'").replace(/\&amp;/g, "&").replace(/\&nbsp;|\&#160;/g, ' ').replace(/\&#(\d+);/g, function (m, n) { try { return String.fromCharCode(parseInt(n, 10)); } catch (e) { return ''; } }).replace(/\&#x([0-9a-fA-F]+);/g, function (m, n) { try { return String.fromCharCode(parseInt(n, 16)); } catch (e) { return ''; } }).replace(/\&(?:[a-zA-Z]{2,8});/g, '');
      }
    }, {
      key: "escape",
      value: function escape(str) {
        return String(str === undefined || str === null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
      }
    }, {
      key: "normalizeHD",
      value: function normalizeHD(name) {
        return String(name === undefined || name === null ? '' : name).replace(/н(?=d(?=$|[\s.,:;!?()\]\/_-]))/gi, 'h');
      }
    }, {
      key: "isHD",
      value: function isHD(name) {
        var match = this.normalizeHD(name).toLowerCase().match(/(?:^|[\s.\-_])(?:hd)(?=$|[\s.,:;!?\)\]\/_-])/i);
        return match ? match[0].trim() : '';
      }
    }, {
      key: "clearHDSD",
      value: function clearHDSD(name) {
        return this.normalizeHD(name).replace(/ hd$| \.hd$/gi, '').replace(/ sd$/gi, '').replace(/ hd | \.hd /gi, ' ').replace(/ sd /gi, ' ');
      }
    }, {
      key: "clearMenuName",
      value: function clearMenuName(name) {
        return name.replace(/^\d+\. /gi, '').replace(/^\d+ /gi, '');
      }
    }, {
      key: "clearChannelName",
      value: function clearChannelName(name) {
        return this.clearHDSD(this.clear(name));
      }
    }, {
      key: "hasArchive",
      value: function hasArchive(channel) {
        if (channel.catchup) {
          var days = parseInt(channel.catchup.days, 10);
          if (!isNaN(days) && days > 0) return days;
        }
        return 0;
      }
    }, {
      key: "canUseDB",
      value: function canUseDB() {
        return DB.db && Lampa.Storage.get('iptv_use_db', 'indexdb') == 'indexdb';
      }
    }]);

    return Utils;
  }();
  var Filters = {
    channels: function channels(list) {
      var only_hd = Compat.field('iptv_only_hd', false);
      var hide_foreign = Compat.field('iptv_hide_foreign', true);
      var hide_orig_only = Compat.field('iptv_hide_orig_only', false);
      var hidden_groups = HiddenGroups.list();
      var hidden_ch = HiddenChannels.list();
      var has_hidden_groups = hidden_groups.length > 0;
      var hide_adult_root = has_hidden_groups && hidden_groups.indexOf('Взрослые') >= 0;
      var auto_groups_on = Compat.field('iptv_auto_groups', true) !== false;

      var out = [];
      for (var i = 0; i < list.length; i++) {
        var channel = list[i];
        if (only_hd && !Filters.isHD(channel)) continue;
        if (hide_foreign && Filters.isForeign(channel)) continue;
        if (hide_orig_only && channel._orig_only) continue;
        if (has_hidden_groups) {
          var grp = channel.group || '';
          if (hide_adult_root && grp.indexOf('Взрослые · ') === 0) continue;
          if (grp && hidden_groups.indexOf(grp) >= 0) continue;
          if (auto_groups_on) {
            var gauto = channel._moved_group || channel._auto_group || (CatCache.autoOf ? CatCache.autoOf(channel) : '') || (AutoGroups.classify(channel.name, channel._group_original) || 'Прочие');
            if (gauto && hidden_groups.indexOf(gauto) >= 0) continue;
          } else {
            if (channel._group_original && hidden_groups.indexOf(channel._group_original) >= 0) continue;
          }
        }
        var chKey = HiddenChannels.key(channel);
        if (chKey && hidden_ch[chKey]) continue;
        out.push(channel);
      }
      return Filters.sort(out);
    },
    isHD: function isHD(channel) {
      if (HDMark.find(channel)) return true;
      if (channel._is_hd_cached !== undefined) return channel._is_hd_cached;
      var text = ((channel.name || '') + ' ' + (channel.group || '')).toLowerCase();
      channel._is_hd_cached = /(^|[\s.\-_(\[\/])(hd|fhd|uhd|hdtv|1080p|1080i|720p|4k)([\s.\-_)\/\]]|$)/.test(text);
      return channel._is_hd_cached;
    },
    isForeign: function isForeign(chOrName) {
      var isObj = chOrName && typeof chOrName === 'object';
      if (isObj && chOrName._is_foreign_cached !== undefined) return chOrName._is_foreign_cached;
      var name = isObj ? chOrName.name : chOrName;
      var codes = '|UA|US|UK|USA|GB|IT|PL|ES|GR|TR|PK|KZ|NL|DE|PT|IL|CZ|BY|AU|FR|HU|SE|CN|BG|AR|MX|JP|RO|RS|MD|GE|AM|AZ|UZ|LT|LV|EE|IN|IR|SA|AE|EG|';
      var t = String(name || '').replace(/\s*\([^)]*\)\s*$/, ' ').trim();
      var guard = 0;
      while (guard++ < 8) {
        var m = t.match(/\s+\b(?:4k|uhd|fhd|hdtv|hd|orig|sd|1080p|1080i|720p)\b\s*$/i);
        if (m) { t = t.slice(0, m.index).trim(); continue; }
        var m2 = t.match(/\s+\d+\s*$/);
        if (m2) { t = t.slice(0, m2.index).trim(); continue; }
        break;
      }
      var m3 = t.match(/(^|\s)([a-zA-Z]{2,3})$/);
      var res = m3 ? codes.indexOf('|' + m3[2].toUpperCase() + '|') >= 0 : false;
      if (isObj) chOrName._is_foreign_cached = res;
      return res;
    },
    menu: function menu(channels) {
      var result = [{ name: '', count: channels.length }];
      var counts = {};
      var order = [];
      for (var i = 0; i < channels.length; i++) {
        var g = channels[i].group;
        if (g === '') continue;
        if (counts[g]) counts[g]++;else { counts[g] = 1; order.push(g); }
      }
      for (var j = 0; j < order.length; j++) {
        result.push({ name: order[j], count: counts[order[j]] });
      }
      return result;
    },
    sortTokens: function sortTokens(str) {
      var ae = String(str || '').toLowerCase().replace(/\u0451/g, '\u0435');
      var ac = /^[\u0400-\u04FF]/.test(ae) ? 0 : 1;
      var tokens = [ac];
      var i = 0, len = ae.length;
      while (i < len) {
        var ch = ae.charCodeAt(i);
        if (ch >= 48 && ch <= 57) {
          var start = i;
          while (i < len && ae.charCodeAt(i) >= 48 && ae.charCodeAt(i) <= 57) i++;
          tokens.push(parseInt(ae.slice(start, i), 10));
        } else {
          var start2 = i;
          while (i < len && (ae.charCodeAt(i) < 48 || ae.charCodeAt(i) > 57)) i++;
          tokens.push(ae.slice(start2, i));
        }
      }
      return tokens;
    },
    cmpTokens: function cmpTokens(ta, tb) {
      if (ta[0] !== tb[0]) return ta[0] - tb[0];
      var len = Math.min(ta.length, tb.length);
      for (var i = 1; i < len; i++) {
        var va = ta[i], vb = tb[i];
        if (va !== vb) return va < vb ? -1 : 1;
      }
      return ta.length - tb.length;
    },
    naturalCmp: function naturalCmp(an, bn) {
      return Filters.cmpTokens(Filters.sortTokens(an), Filters.sortTokens(bn));
    },
    sort: function sort(list) {
      var type = Compat.field('iptv_channel_sort', 'name');
      if (type !== 'default' && type !== 'name' && type !== 'hd' && type !== 'hd_alpha') type = 'name';
      if (type == 'default') return list;
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (!c._sort_tokens || c._sort_tokens_name !== c.name) {
          c._sort_tokens = Filters.sortTokens(c.name);
          c._sort_tokens_name = c.name;
        }
      }
      if (type == 'name') {
        list.sort(function (a, b) { return Filters.cmpTokens(a._sort_tokens, b._sort_tokens); });
      } else if (type == 'hd') {
        list.sort(function (a, b) { return (Filters.isHD(b) ? 1 : 0) - (Filters.isHD(a) ? 1 : 0); });
      } else if (type == 'hd_alpha') {
        list.sort(function (a, b) {
          var ha = Filters.isHD(a) ? 0 : 1, hb = Filters.isHD(b) ? 0 : 1;
          if (ha !== hb) return ha - hb;
          return Filters.cmpTokens(a._sort_tokens, b._sort_tokens);
        });
      }
      return list;
    },
    reload: function reload() {
      if (window.cub_iptv_reload) window.cub_iptv_reload();
    }
  };
  var AutoGroups = {
    order: ['', 'Федеральные', 'Новостные', 'Кино и Сериалы', 'Кинозалы (Авторские)', 'Детские', 'Развлекательные', 'Познавательные', 'Музыка', 'Спорт', 'Региональные', 'Религиозные', 'Прочие'],
    _cache: {},
    rx: function rx(tokens) {
      var parts = [];
      for (var i = 0; i < tokens.length; i++) {
        var t = tokens[i];
        if (t.charAt(0) == '#') parts.push('(^|[^а-яёa-z0-9])(?:' + t.slice(1) + ')(?=$|[^а-яёa-z0-9])');
        else parts.push(t);
      }
      return new RegExp(parts.join('|'), 'i');
    },
    rules: null,
    rulesList: function rulesList() {
      if (this.rules) return this.rules;
      var rx = this.rx;
      this.rules = [
        [rx(['мульт','мультипликац','анимац','картун','картон','kartoon','детск','дети','детям','карусель','дисней','disney','никелодеон','nickelodeon','cartoon','gulli','boomerang','tiji','аниме','малыш','беби','baby','kids','junior','gametoon','фиксик','смешарик','барбоскин','лунтик','маша и медведь','щенячий','свинка пеппа','три кота','ну, погоди','том и джерри','губка боб','чип и дейл','утиные','союзмульт','ералаш','рыжий','#о!','мультиландия','мультимузыка','киномульт','venera','радость моя','тамыр','шаян','чижик','лёва','типтоп','сказки зайки','в гостях у сказки','капитан фантастика','duck tv','jimjam','nick jr','nicktoons','kinokazka','тооку','кроха','скуби-ду','далматинец','аладдин','вспыш','вуди вудпекер','даша-путешественница','енот','крепыш','леди баг','микки маус','мишки гамми','простоквашино','пчёлка майя','рапунцель','розовая пантера','смурфик','суперкрошки','тимон и пумба']), 'Детские'],
        [rx(['муз-тв','муз тв','#муз','музык','music','#mtv','шансон','европа плюс','радио','trace','mezzo','bridge','#маэстро','songtv','lo-?fi','ру\\.тв','ru\\.tv','жара','mcm','nrj','viva','deluxe','#рок','#rock','#рэп','#rap','#метал','#metal','#хит','#hit','ретро','retro','диско','джаз','jazz','концерт','караоке','курай','maidan','о2тв','страна тв','восток тв','жар птица','plan_b','aiva','1hd','fon music','stingray','v2beat','балет опера','магнитофон','dj set','britney','jackson','modern talking','король и шут','музсоюз','хит-парад','dance tv','deejay','kiss kiss','kronehit','rfm','now 80s']), 'Музыка'],
        [rx(['матч','футбол','хоккей','бокс','бойцов','борьб','спорт','#кхл','ufc','wwe','boxing','fight','eurosport','сетанта','setanta','теннис','tennis','биатлон','фигурн','гольф','golf','снукер','дартс','geo super','okko','окко','dazn','espn','bein','sky sport','arena sport','удар','#мяч','волейбол','старт','триколор спорт','vip sport','pimple','fint ga','betking','fuel tv','extreme sports','red bull','qazsport','qsport','живи!','живи активно','russian extreme','mma-tv','sportcast','sr sport','be on edge','v sport','vital sport','tivibu','tnt sports','tring sport','trt spor','cytavision','eleven sports','fox sports','magenta sport','nova sport','spor smart','canal 11','liverpool','benfica']), 'Спорт'],
        [rx(['^bcu ','^cineman','^yosso','^veles','^tviksel','^strahtv','^citrus','^magic ','^eye ','^fresh ','^top ','^pg ','^ms ','^vf ','^mm ','^z!','^box ','^liberty ','^mytv','^kinojam','^vhs-ка','^kion','^start ','^premier','^okko ','^wink','^ivi','^кинопоиск','^kinopoisk','^megogo','^sweet','^sky cinema','^cinemax','^starz','^flx','^k1 ','^k2 ','гарри поттер','властелин колец','звездные войны','форсаж','терминатор','тарантино','гай ричи','нолан','балабанов','гайдай','зал [0-9]+','кинозал']), 'Кинозалы (Авторские)'],
        [rx(['кино','фильм','movie','cinema','сериал','синема','tv1000','kino','рязанов','ностальг','amedia','viju','hbo','netflix','marvel','#dc','\\.black','\\.red','\\.sci-fi','4ever','9-1-1','bollywood','detectivejam','familyjam','#fan','flixsnip','#fx','hd media','hollywood','now series','saga tv','scream','shot tv','start air','sumiko','trash','ultra hd cinema','vesna','viasat','блокбастер','госфильмофонд','день победы','дом кино','дорама','душевное','еврокино','иллюзион','индийское','#индия','камеди','кинеко','кион хит','комедийное','#комедия','лавстори','любимое','мир сериала','мосфильм','мужское','наше hd','наше мужское','наше новое','#нст','нтв хит','остросюжетное','победа','премиальное','про любовь','родное кино','романтичное','русский бестселлер','русский детектив','русский иллюзион','русский роман','сапфир','советская киноклассика','страшное','тв 21','твое тв','феникс плюс','хит hd','шокирующее']), 'Кино и Сериалы'],
        [rx(['da vinci','вегетариан','космическ','психолог','здоров','загородн','#успех','кто есть кто','#патриот','#ратник','мир вокруг','#орел и решка','драйв','#арсенал','зоопарк','аппетит','журнал','#повар','rt ?док','rt ?doc','discovery','nat ?geo','national geo','animal planet','истори','наук','познан','знани','365 дней','техно','техник','#охот','рыбал','кулинар','готовим','усадьба','#дача','#авто','путешеств','travel','вокруг света','планета','загадки','тайн','природ','животн','explor','documentar','мода','#еда','вкусн','оружие','стройк','егэ','бобёр','бобер','дикий','дикая','моя планета','моя стихия','поехали','телекафе','точка отрыва','tlc','hgtv','investigation','океан','нано','terra','museum','food','outdoor','вопросы и ответы','глазами туриста','диалоги о рыбалке','доктор','домашние животные','зоо тв','криминальное','кто куда','мужской','наша сибирь','наша тема','пёс и ко','про бизнес','ржд тв','т24','тбв','точка\\.рф','трофей','успех','big planet','curiosity','english class','english club','fashion','home 4k','love nature','#nano','rtg','sea tv','univer tv','world fashion','#арт','большая азия','#вкус','#время','калейдоскоп','конгресс тв','#кухня','#легенда','#мама','наше наследие','нтв право','нтв стиль','первый российский национальный','#тайна']), 'Познавательные'],
        [rx(['рбк','извести','вести','вестник','news','новост','cnn','bbc','#dw','deutsche welle','france 24','al ?jazeera','дождь','деловой','бизнес','business','bloomberg','информ','rtvi','настоящее время','лдпр','красная линия','#вместе-?рф','москва 24','euronews','cgtn','nhk','экоспаскоми','центральное телевидение','крик тв','#rt','инфоканал','ртр планета']), 'Новостные'],
        [rx(['#че','#ю','2x2','#тв ?-?3','#тнт4','пятниц','#суббота','юмор','шоу','позитив','сарафан','смех','анекдот','прикол','#квн','каламбур','маски шоу','уральские пельмени','однажды в россии','баня','ключ','солнце','театр','лапки live','женский журнал','большой эфир','продвижение','gags','dtx','epic','luxury','myzen','quadro','зал суда','перец','плюс/минус 16','ю тв']), 'Развлекательные'],
        [rx(['#первый','#россия','#нтв','#тнт(?! ?4)','#рен ?тв','ren ?tv','#пятый','#звезда','#стс','домашний','#мир','твц','#тв ?-?ц','#отр','культура','#тв ?центр','санкт','ртр']), 'Федеральные'],
        [rx(['спас','#союз','никея','православ','христиан','церков','псалм','молитв','gospel','ewtn','#cbn','радонеж','#вера','#бог','коран','мусульман','намаз','мечет','islam','#собор','#храм','#надежда','хузур','#открытый мир','gnc']), 'Религиозные'],
        [rx(['архыз','мурманск','кубан','#дон','тверь','вятка','саратов','волгоград','приморь','крым','севастопол','белгород','липецк','#тула','рязан(?!ов)','пермь','челябинск','красноярск','иркутск','владивосток','воронеж','#орел(?! и решка)','брянск','тамбов','курск','смоленск','псков','новгород','хабаровск','#омск','#томск','тюмень','новосибирск','краснодар','#ростов','самар','#уфа','башкир','татар','#чуваш','мордов','#коми','якут','камчатк','сахалин','#амур','#алтай','бурят','калмык','дагестан','чечн','ингуш','кабардин','осет','адыг','карача','карел','архангельск','вологод','череповец','костром','ярослав','иваново','владимир(?! vysotsk|аский)','нижний новгород','казан','екатеринбург','магнитогорск','сургут','ханты','ямал','оренбург','урган','ульяновск','пенз','#киров','сыктывкар','ставропол','астрахан','#обл','области','регион','губерни','местн','городск','#город','тв-ком','тв ком','аист','#360','360°','#бст','#бтк','#отв','#твк','прима','точка тв']), 'Региональные']
      ];
      return this.rules;
    },
    hintsList: function hintsList() {
      if (this.hints) return this.hints;
      var rx = this.rx;
      this.hints = [
        [rx(['спорт']), 'Спорт'],
        [rx(['музык']), 'Музыка'],
        [rx(['мульт','детск','детям','дети']), 'Детские'],
        [rx(['кино']), 'Кино и Сериалы'],
        [rx(['новост','news','информ']), 'Новостные'],
        [rx(['познав','документ','наук','образов']), 'Познавательные'],
        [rx(['развлек','юмор']), 'Развлекательные'],
        [rx(['регион','местн']), 'Региональные'],
        [rx(['религ']), 'Религиозные'],
        [rx(['федер','эфир','общие','основн','general']), 'Федеральные'],
        [rx(['movie','cinema','film','series']), 'Кино и Сериалы'],
        [rx(['sport']), 'Спорт'],
        [rx(['kid','child','cartoon','anim']), 'Детские'],
        [rx(['music']), 'Музыка'],
        [rx(['doc','scienc','histor','natur','travel','educat','хобби','познав']), 'Познавательные'],
        [rx(['entertain','humor','show','развлек']), 'Развлекательные'],
        [rx(['region','local','город']), 'Региональные'],
        [rx(['relig']), 'Религиозные']
      ];
      return this.hints;
    },    kidsRx: /(мульт|анимац|мультипликац|картун|картон|cartoon|kartoon|детск|детям|дети|малыш|беби|baby|kids|дисней|disney|никелодеон|nickelodeon|gulli|boomerang|tiji|карусель|junior|gametoon)/,
    pornRx: /(порно|porn|xxx|хентай|hentai|эрот|erotic|секс|sex|hustler|playboy|brazzers|venus|private|dorcel|bangbros|blacked)/,
    isAdultGroup: function isAdultGroup(name) {
      var t = (name || '').toLowerCase();
      if (/(^|[^а-яёa-z0-9])юмор\s*18\+/.test(t)) return false;
      if (this.kidsRx.test(t) && !this.pornRx.test(t)) return false;
      return /(^|[^а-яёa-z0-9])(18\+|xxx|adult|erotic|porn|порно|эрот|для взрослых|взросл|hustler|playboy|brazzers|venus|private)/.test(t);
    },
    isAdultChannel: function isAdultChannel(ch) {
      if (ch && ch._is_adult_cached !== undefined) return ch._is_adult_cached;
      var name = ((ch && ch.name) || '').toLowerCase();
      var group = ((ch && (ch.group || ch._group_original)) || '').toLowerCase();
      var res = false;
      if (!/(^|[^а-яёa-z0-9])юмор\s*18\+/.test(name)) {
        var adult = /(^|[^а-яёa-z0-9])(18\+|xxx|adult|erotic|porn|порно|эрот|взросл|hustler|playboy|brazzers|venus|private)/.test(name) || this.isAdultGroup(group);
        if (adult) {
          var kids = this.kidsRx.test(name);
          var porn = this.pornRx.test(name);
          res = !(kids && !porn);
        }
      }
      if (ch && typeof ch === 'object') ch._is_adult_cached = res;
      return res;
    },
    _cacheCount: 0,
    classify: function classify(name, hint) {
      var ckey = (name || '') + '|' + (hint || '');
      if (this._cache[ckey] !== undefined) return this._cache[ckey];
      if (this._cacheCount > 5000) { this._cache = {}; this._cacheCount = 0; }
      var t = (name || '').toLowerCase().replace(/^\s*\d+\s*[.)\-—]+/, ' ').replace(/ hd$| fhd$| uhd$| 4k$/i, '');
      var rules = this.rulesList();
      var res = '';
      for (var i = 0; i < rules.length; i++) {
        if (rules[i][0].test(t)) { res = rules[i][1]; break; }
      }
      if (!res && hint) {
        var h = hint.toLowerCase();
        var hints = this.hintsList();
        for (var j = 0; j < hints.length; j++) {
          if (hints[j][0].test(h)) { res = hints[j][1]; break; }
        }
      }
      this._cache[ckey] = res;
      this._cacheCount++;
      return res;
    }
  };
  Object.assign(AutoGroups, {
    apply: function apply(channels) {
      var enabled = Compat.field('iptv_auto_groups', true) !== false;
      for (var i = 0; i < channels.length; i++) {
        var c = channels[i];
        if (c._group_original === undefined) c._group_original = c.group || '';
        if (this.isAdultChannel(c)) {
          c.group = this.adultOf(c.name, c._group_original);
          c._auto_group = c.group;
          continue;
        }
        if (enabled) {
          c._auto_group = this.classify(c.name, c._group_original) || 'Прочие';
          c.group = c._auto_group;
        } else {
          c.group = c._group_original;
        }
      }
      return channels;
    },
    adultOrder: ['Студии', 'Эротика', 'Red TV', 'Кино 18+', 'Подборки', 'Веб-камы', 'Лесби/Гей/Транс', 'Анимация'],
    adultRules: null,
    adultRulesList: function adultRulesList() {
      if (this.adultRules) return this.adultRules;
      var rx = this.rx;
      this.adultRules = [
        [rx(['#lesb', 'lesbian', 'lesbea', 'girlsway', 'euro girls', '#гей', '#gay', '#транс', '#trans']), 'Лесби/Гей/Транс'],
        [rx(['#cams', '#cam', 'webcam', 'web cam', 'xpanded', 'penthouse reality']), 'Веб-камы'],
        [rx(['hentai', 'хентай', 'аниме 18']), 'Анимация'],
        [rx(['dorcel', 'lust cinema', 'cineman', 'grindhouse', 'граиндхаус', 'кино 18', '18 кино', 'tviksel', 'tvixsel']), 'Кино 18+'],
        [rx(['compilation', 'подборка', 'amateurs', 'fap tv']), 'Подборки'],
        [rx(['red tv', 'redxxx', 'red xxx', 'redlight']), 'Red TV'],
        [rx(['metart', 'sexart', 'pink erotic', 'русская ночь', 'искушен', 'соблазн', 'erotic', 'erotica', '#эротика', '#эрот', 'эротика', 'nubile', 'femjoy', 'holly randall', 'mpl studio', 'x-art', 'xart', 'vivthomas', 'joybear', 'venus', 'playboy']), 'Эротика'],
        [rx(['brazzers', 'bang bros', 'bangbros', 'evil angel', 'tushy', 'naughty america', 'vixen', 'deeper', 'blacked', 'mofos', 'reality kings', 'digital playground', 'private', 'hustler', 'cumlouder', 'wicked', 'jules jordan', 'liberty', 'studio']), 'Студии']
      ];
      return this.adultRules;
    },
    adultClassify: function adultClassify(name, hint) {
      var t = (name || '').toLowerCase().replace(/^\s*\d+\s*[.)\-—]+/, ' ').replace(/ hd$| fhd$| uhd$| 4k$/i, '');
      if (hint) t += ' ' + hint.toLowerCase();
      var rules = this.adultRulesList();
      for (var i = 0; i < rules.length; i++) {
        if (rules[i][0].test(t)) return rules[i][1];
      }
      return 'Студии';
    },
    adultOf: function adultOf(name, hint) {
      if (Compat.field('iptv_adult_subgroups', true) === false) return 'Взрослые';
      return 'Взрослые · ' + this.adultClassify(name, hint);
    },
    isAdultSub: function isAdultSub(name) {
      return (name || '').indexOf('Взрослые · ') === 0;
    },
    adultOrderIdx: function adultOrderIdx(name) {
      var sub = (name || '').replace(/^Взрослые · /, '');
      var i = this.adultOrder.indexOf(sub);
      return i < 0 ? 99 : i;
    },
    sortMenu: function sortMenu(menu) {
      var idx = {};
      for (var i = 0; i < this.order.length; i++) idx[this.order[i]] = i;
      var list = [];
      for (var j = 0; j < menu.length; j++) {
        var name = menu[j].name || '';
        var o = idx[name] !== undefined ? idx[name] : 900 + j;
        if (this.isAdultGroup(name)) o = 9999;
        if (this.isAdultSub(name)) o = 10000 + this.adultOrderIdx(name);
        list.push({ item: menu[j], o: o, p: j });
      }
      list.sort(function (a, b) { return a.o - b.o || a.p - b.p; });
      var out = [];
      for (var k = 0; k < list.length; k++) out.push(list[k].item);
      return out;
    }
  });

  var HDMark = {
    key: function key(channel) {
      return Lampa.Storage.get('iptv_favorite_save', 'url') == 'name' ? 'name:' + Utils.clearChannelName(channel.name) : 'url:' + channel.url;
    },
    find: function find(channel) {
      var marks = Compat.array('iptv_hd_marks');
      return Array.isArray(marks) && marks.indexOf(this.key(channel)) >= 0;
    },
    add: function add(channel) {
      var marks = Compat.array('iptv_hd_marks');
      if (!Array.isArray(marks)) marks = [];
      var k = this.key(channel);
      if (marks.indexOf(k) < 0) marks.push(k);
      Compat.set('iptv_hd_marks', marks);
    },
    remove: function remove(channel) {
      var marks = Compat.array('iptv_hd_marks');
      if (!Array.isArray(marks)) marks = [];
      var k = this.key(channel);
      Compat.set('iptv_hd_marks', marks.filter(function (m) { return m !== k; }));
    },
    toggle: function toggle(channel) {
      this.find(channel) ? this.remove(channel) : this.add(channel);
    }
  };
  var Sync = {
    enabled: function enabled() {
      return Lampa.Storage.get('iptv_sync_backup', true) !== false;
    },
    saveFavorites: function saveFavorites() {
      if (!this.enabled()) return;
      try { Compat.set('iptv_favorite_channels', favorites); } catch (e) {}
    },
    saveLocked: function saveLocked() {
      if (!this.enabled()) return;
      try { Compat.set('iptv_locked_channels', locked); } catch (e) {}
    },
    saveParams: function saveParams(id, params) {
      if (!this.enabled()) return;
      try { Compat.set('iptv_sync_params_' + id, params); } catch (e) {}
    },
    loadParams: function loadParams(id) {
      return this.enabled() ? Compat.object('iptv_sync_params_' + id) : null;
    },
    savePlaylist: function savePlaylist(id, data) {
      if (!this.enabled()) return;
      try {
        var str = JSON.stringify(data);
        if (str.length < 250000) Compat.set('iptv_sync_playlist_' + id, str);
      } catch (e) {}
    },
    loadPlaylist: function loadPlaylist(id) {
      if (!this.enabled()) return null;
      var o = Compat.object('iptv_sync_playlist_' + id);
      for (var k in o) return o;
      return null;
    },
    check: function check() {
      var stored_f = Compat.array('iptv_favorite_channels');
      if (Array.isArray(stored_f) && stored_f.length) {
        var changed = false;
        stored_f.forEach(function (f) {
          if (!Favorites.find(f)) {
            favorites.push(f);
            if (Utils.canUseDB()) DB.addData('favorites', f[Favorites.key()], f)["catch"](function () {});
            changed = true;
          }
        });
        if (changed) this.saveFavorites();
      }
      var stored_l = Compat.array('iptv_locked_channels');
      if (Array.isArray(stored_l) && stored_l.length) {
        var changed_l = false;
        stored_l.forEach(function (k) {
          if (!Locked.find(k)) {
            locked.push(k);
            if (Utils.canUseDB()) DB.addData('locked', k, k)["catch"](function () {});
            changed_l = true;
          }
        });
        if (changed_l) this.saveLocked();
      }
    }
  };

  var HiddenGroups = {
    list: function list() {
      var l = Compat.array('iptv_hidden_groups');
      return Array.isArray(l) ? l : [];
    },
    hidden: function hidden(name) {
      return this.list().indexOf(name) >= 0;
    },
    add: function add(name) {
      var l = this.list();
      if (l.indexOf(name) < 0) {
        l.push(name);
        Compat.set('iptv_hidden_groups', l);
      }
    },
    remove: function remove(name) {
      Compat.set('iptv_hidden_groups', this.list().filter(function (n) { return n !== name; }));
    },
    showManager: function showManager() {
      var autoEnabled = Compat.field('iptv_auto_groups', true) !== false;
      var cats = CatCache.cats;
      var orderList = [];
      if (autoEnabled) {
        orderList = AutoGroups.order.slice(1).concat(['Взрослые']);
      } else {
        orderList = CatCache.order.filter(function (name) {
          return !AutoGroups.isAdultSub(name) && name !== 'Взрослые';
        });
        if (cats['Взрослые'] || CatCache.order.some(function (n) { return AutoGroups.isAdultSub(n); })) {
          orderList.push('Взрослые');
        }
        if (!orderList.length) {
          Compat.noty(Lampa.Lang.translate('iptv_cats_empty'));
          return;
        }
      }
      var hidden = this.list();
      var items = orderList.map(function (name) {
        var isHidden = hidden.indexOf(name) >= 0;
        return {
          title: (isHidden ? '🚫 ' : '✅ ') + name,
          subtitle: cats[name] !== undefined ? (Lampa.Lang.translate('iptv_cats_count') + ': ' + cats[name]) : '',
          name: name
        };
      });
      Lampa.Select.show({
        title: Lampa.Lang.translate('iptv_cats_title'),
        items: items,
        onSelect: function onSelect(sel) {
          if (!HiddenGroups.hidden(sel.name)) {
            HiddenGroups.add(sel.name);
            Compat.noty(Lampa.Lang.translate('iptv_group_hidden_noty') + ' \u00AB' + sel.name + '\u00BB');
          } else {
            HiddenGroups.remove(sel.name);
            Compat.noty(Lampa.Lang.translate('iptv_group_shown_noty') + ' \u00AB' + sel.name + '\u00BB');
          }
          if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
          HiddenGroups.showManager();
        },
        onBack: function onBack() {
          var act = Lampa.Activity.active();
          if (act && act.component === 'iptv') Lampa.Controller.toggle('iptv_menu');
          else Lampa.Settings.create('iptv');
        }
      });
    }
  };

  var CatCache = {
    cats: {},
    auto: {},
    order: [],
    build: function build(channels) {
      var cats = {};
      var autos = {};
      for (var i = 0; i < channels.length; i++) {
        var c = channels[i];
        var names = [];
        var native = c._group_original || '';
        var adult = AutoGroups.isAdultChannel(c);
        var auto = c._moved_group || c._auto_group || (adult ? AutoGroups.adultOf(c.name, native) : (AutoGroups.classify(c.name, native) || 'Прочие'));
        if (native) names.push(native);
        if (names.indexOf(auto) < 0) names.push(auto);
        if (c.group && names.indexOf(c.group) < 0) names.push(c.group);
        autos[c.name] = auto;
        for (var j = 0; j < names.length; j++) {
          if (!cats[names[j]]) cats[names[j]] = 0;
          cats[names[j]]++;
        }
      }
      var adultSum = 0;
      for (var cn in cats) if (AutoGroups.isAdultSub(cn)) adultSum += cats[cn];
      if (adultSum) cats['Взрослые'] = (cats['Взрослые'] || 0) + adultSum;
      this.cats = cats;
      this.auto = autos;
      var order = AutoGroups.order || [];
      var idx = {};
      for (var k = 0; k < order.length; k++) idx[order[k]] = k;
      var list = Object.keys(cats).map(function (n) { return { name: n, count: cats[n] }; });
      list.sort(function (a, b) {
        var oa = idx[a.name] !== undefined ? idx[a.name] : 900;
        var ob = idx[b.name] !== undefined ? idx[b.name] : 900;
        if (oa !== ob) return oa - ob;
        if (AutoGroups.isAdultGroup(a.name)) return 1;
        if (AutoGroups.isAdultGroup(b.name)) return -1;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      });
      this.order = [];
      for (var m = 0; m < list.length; m++) this.order.push(list[m].name);
    },
    autoOf: function autoOf(channel) {
      return (this.auto && this.auto[channel.name]) || '';
    }
  };
  var HiddenChannels = {
    list: function list() {
      return Compat.object('iptv_hidden_channels');
    },
    hidden: function hidden(base) {
      return !!this.list()[base];
    },
    key: function key(channel) {
      return channel._dedup_base || (channel._dedup_info && channel._dedup_info.base) || (Dedup.info(channel.name) || {}).base || '';
    },
    hide: function hide(channel) {
      var base = this.key(channel);
      if (!base) return;
      var o = this.list();
      if (!o[base]) o[base] = {
        name: Utils.clearChannelName(channel.name) || channel.name,
        group: channel.group || '',
        orig: channel._group_original || channel.group || ''
      };
      Compat.set('iptv_hidden_channels', o);
    },
    restore: function restore(base) {
      var o = this.list();
      delete o[base];
      Compat.set('iptv_hidden_channels', o);
    },
    restoreAll: function restoreAll() {
      Compat.set('iptv_hidden_channels', {});
    },
    groupOf: function groupOf(name, orig, group) {
      var hint = orig || group || '';
      var autoEnabled = Compat.field('iptv_auto_groups', true) !== false;
      if (autoEnabled) {
        if (AutoGroups.isAdultChannel({ name: name, group: hint })) return AutoGroups.adultOf(name, hint);
        return AutoGroups.classify(name, hint) || group || 'Прочие';
      }
      return orig || group || 'Прочие';
    },
    showSelect: function showSelect() {
      var o = this.list();
      var keys = Object.keys(o);
      if (!keys.length) return Compat.noty(Lampa.Lang.translate('iptv_hidden_empty'));
      var items_by_group = {};
      var order = [];
      keys.forEach(function (k) {
        var v = o[k];
        var name = typeof v == 'string' ? v : ((v && v.name) || k);
        var orig = (typeof v == 'object' && v && v.orig) || '';
        var grp = (typeof v == 'object' && v && v.group) || '';
        var folder = HiddenChannels.groupOf(name, orig, grp);
        if (!items_by_group[folder]) {
          items_by_group[folder] = [];
          order.push(folder);
        }
        items_by_group[folder].push({ title: name, base: k });
      });
      var idx = {};
      for (var i = 0; i < AutoGroups.order.length; i++) idx[AutoGroups.order[i]] = i;
      order.sort(function (a, b) {
        var ao = AutoGroups.isAdultSub(a) ? 10000 + AutoGroups.adultOrderIdx(a) : (AutoGroups.isAdultGroup(a) ? 9999 : (idx[a] !== undefined ? idx[a] : 900));
        var bo = AutoGroups.isAdultSub(b) ? 10000 + AutoGroups.adultOrderIdx(b) : (AutoGroups.isAdultGroup(b) ? 9999 : (idx[b] !== undefined ? idx[b] : 900));
        if (ao !== bo) return ao - bo;
        return a < b ? -1 : a > b ? 1 : 0;
      });
      var fitems = order.map(function (folder) {
        return { title: folder, sub: Lampa.Lang.translate('iptv_cats_count') + ': ' + items_by_group[folder].length, folder: folder };
      });
      fitems.unshift({ title: Lampa.Lang.translate('iptv_hidden_restore_all') + ' (' + keys.length + ')', restoreall: true });
      Lampa.Select.show({
        title: Lampa.Lang.translate('iptv_hidden_title'),
        items: fitems,
        onSelect: function onSelect(sel) {
          if (sel.restoreall) {
            HiddenChannels.restoreAll();
            Compat.noty(Lampa.Lang.translate('iptv_hidden_restored_all_noty'));
            if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
            return;
          }
          var list = items_by_group[sel.folder].slice();
          var citems = list.slice();
          if (list.length > 1) citems.unshift({ title: Lampa.Lang.translate('iptv_hidden_restore_folder') + ' (' + list.length + ')', restorefolder: true });
          Lampa.Select.show({
            title: sel.folder,
            items: citems,
            onSelect: function onSelect(sel2) {
              if (sel2.restorefolder) {
                list.forEach(function (it) { HiddenChannels.restore(it.base); });
              } else {
                HiddenChannels.restore(sel2.base);
              }
              Compat.noty(Lampa.Lang.translate('iptv_hidden_restored_noty'));
              if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
            },
            onBack: function onBack() {
              HiddenChannels.showSelect();
            }
          });
        },
        onBack: function onBack() {
          var act = Lampa.Activity.active();
          if (act && act.component === 'iptv') Lampa.Controller.toggle('iptv_menu');
          else Lampa.Settings.create('iptv');
        }
      });
    }
  };

  var QualityPref = {
    all: function all() {
      var p = Lampa.Storage.get('iptv_quality_pref', '{}');
      return typeof p == 'object' && !Array.isArray(p) ? p : {};
    },
    get: function get(base) {
      return this.all()[base] || '';
    },
    set: function set(base, url) {
      var p = this.all();
      if (url) p[base] = url;else delete p[base];
      Compat.set('iptv_quality_pref', p);
    }
  };

  var Dedup = {
    qrank: function qrank(q) {
      if (q === 'uhd') return 4;
      if (q === 'fhd') return 3;
      if (q === 'hd') return 2;
      if (q === 'sd') return 0;
      return 1;
    },
    qlabel: function qlabel(q) {
      if (q === 'uhd') return '4K';
      if (q === 'fhd') return 'FHD';
      if (q === 'hd') return 'HD';
      if (q === 'sd') return 'SD';
      return 'Обычный';
    },
    targetShift: function targetShift() {
      var base = 3;
      return -new Date().getTimezoneOffset() / 60 - base;
    },
    info: function info(name) {
      var s = String(name || '').toLowerCase().replace(/\s+/g, ' ').trim();
      var shift = 0;
      var sm = s.match(/(?:^|\s)([+-])(\d{1,2})(?=\s*\(|$|\s+\b(?:orig|fhd|uhd|hdr|4k|hdtv|hd|2160p|1080p|720p|sd|50|old)\b)/);
      if (sm) {
        var sv = parseInt(sm[2], 10);
        if (sv >= 0 && sv <= 12) {
          shift = sm[1] === '+' ? sv : -sv;
          s = (s.slice(0, sm.index) + ' ' + s.slice(sm.index + sm[0].length)).replace(/\s+/g, ' ').trim();
        }
      }
      var brackets = '';
      var quality = 'normal';
      var isOrig = false;
      var consumed = '';
      var reTok = /(?:\s*(?:\[[^\]]*\]|\b(?:orig|original|fhd|uhd|hdr|4k|hdtv|hd|2160p|1080p|1080i|720p|sd|hevc|h265|50|60|50fps|60fps|vip|raw|old|резерв|backup)\b)(?:\s+\d{2,})?)+\s*$/i;
      var reBr = /\s*\([^()]*\)\s*$/;
      var guard = 0;
      while (guard++ < 12) {
        var changed = false;
        var tm = s.match(reTok);
        if (tm) { consumed = tm[0] + consumed; s = s.slice(0, tm.index).trim(); changed = true; }
        var bm = s.match(reBr);
        if (bm) { brackets = bm[0].trim() + ' ' + brackets; s = s.slice(0, bm.index).trim(); changed = true; }
        if (!changed) break;
      }
      if (quality === 'normal' && brackets) {
        var bt = brackets.toLowerCase();
        if (/uhd|hdr|4k|2160p/.test(bt)) quality = 'uhd';
        else if (/fhd|1080p/.test(bt)) quality = 'fhd';
        else if (/(^|[^a-z0-9])hd([^a-z0-9]|$)/.test(bt)) quality = 'hd';
      }
      var variant = '';
      var vm = consumed.match(/\b(50|old)\b/i);
      if (vm) variant = vm[1];
      if (consumed) {
        consumed.replace(/(orig|fhd|uhd|4k|hdtv|hd|2160p|1080p|720p|sd)/g, function (t) {
          if (t === 'orig') isOrig = true;
          else if (t === 'uhd' || t === 'hdr' || t === '4k' || t === '2160p') {
            if (quality === 'normal' || quality === 'fhd' || quality === 'hd' || quality === 'sd') quality = 'uhd';
          } else if (t === 'fhd' || t === '1080p') {
            if (quality === 'normal' || quality === 'hd' || quality === 'sd') quality = 'fhd';
          } else if (t === 'hd' || t === 'hdtv' || t === '720p') {
            if (quality === 'normal' || quality === 'sd') quality = 'hd';
          } else if (t === 'sd') {
            if (quality === 'normal') quality = 'sd';
          }
          return t;
        });
      }
      var base = s.trim().replace(/[\s.,;:!\-\u2013\u2014_]+$/g, '').replace(/\b0+(\d)/g, '$1');
      return { base: base, quality: quality, orig: isOrig, shift: shift, variant: variant };
    },
    isAdultCh: function isAdultCh(ch) {
      return AutoGroups.isAdultChannel(ch);
    },
    rank: function rank(ch, tShift) {
      var k = 0;
      if (ch._dedup_foreign) k += 100000;
      k += (4 - Dedup.qrank(ch._dedup_quality)) * 1000;
      if (ch._dedup_orig) k += 100;
      var sh = ch._dedup_shift || 0;
      k += Math.abs(sh - tShift);
      return k;
    },
    pick: function pick(list, prefs, defq, tShift) {
      var pref_url = prefs[list[0]._dedup_base] || '';
      var best = pref_url ? list.filter(function (c) { return c.url == pref_url; })[0] : null;
      if (!best) {
        if (defq && defq != 'best') {
          var exact = list.filter(function (c) { return c._dedup_quality == defq; });
          if (exact.length) {
            best = exact.slice().sort(function (a, b) {
              return Dedup.rank(a, tShift) - Dedup.rank(b, tShift);
            })[0];
          }
        }
        if (!best) {
          best = list.slice().sort(function (a, b) {
            return Dedup.rank(a, tShift) - Dedup.rank(b, tShift);
          })[0];
        }
      }
      return best;
    },
    markMerged: function markMerged(ch, arr) {
      try {
        Object.defineProperty(ch, 'merged', { value: arr, enumerable: false, configurable: true, writable: true });
      } catch (e) { try { ch._merged_fallback = arr; } catch (e2) {} }
    },
    mergedOf: function mergedOf(ch) {
      return ch.merged !== undefined ? ch.merged : (ch._merged_fallback || null);
    }
  };
  Object.assign(Dedup, {
    apply: function apply(channels) {
      if (!channels || !channels.length) return channels;
      for (var r = 0; r < channels.length; r++) {
        var rc = channels[r];
        rc.merged = null;
        rc._merged_fallback = null;
        rc._orig_only = false;
        if (rc._name_original) {
          rc.name = rc._name_original;
          delete rc._name_original;
        }
      }
      var merge = Compat.field('iptv_dedup_quality', true);
      if (!merge) return channels;

      var groups = {};
      var order = [];
      var used_urls = {};
      var out = [];
      var prebase = {};
      var prefs = QualityPref.all();
      var defq = Compat.field('iptv_default_quality', 'hd');
      var tShift = Dedup.targetShift();

      for (var i = 0; i < channels.length; i++) {
        var c = channels[i];
        if (!c._dedup_info) c._dedup_info = Dedup.info(c.name);
        var pb = c._dedup_info.base;
        if (pb) {
          c._tmp_base = pb;
          prebase[pb] = 1;
        } else {
          c._tmp_base = '';
        }
      }

      for (var j = 0; j < channels.length; j++) {
        var c2 = channels[j];
        var pm = c2._tmp_base.match(/^(.*?)\s+(\d{2,})$/);
        if (pm && pm[1].trim() && prebase[pm[1].trim()]) c2._tmp_base = pm[1].trim();
      }

      for (var k = 0; k < channels.length; k++) {
        var c3 = channels[k];
        var isAd = Dedup.isAdultCh(c3);
        var inf = c3._dedup_info;
        var base = c3._tmp_base || inf.base || 'url:' + c3.url;

        var z = isAd ? 'a' : 'n';
        if (c3.url && used_urls[z + '|' + c3.url]) continue;
        if (c3.url) used_urls[z + '|' + c3.url] = true;
        c3._dedup_base = base;
        c3._dedup_quality = inf.quality;
        c3._dedup_orig = inf.orig;
        c3._dedup_shift = inf.shift;
        c3._dedup_variant = inf.variant || '';
        c3._dedup_foreign = Filters.isForeign(c3);
        var gkey = z + '|' + base;
        if (!groups[gkey]) {
          groups[gkey] = { variants: [] };
          order.push(gkey);
        }
        groups[gkey].variants.push(c3);
      }

      for (var m = 0; m < order.length; m++) {
        var list = groups[order[m]].variants;
        if (list.length === 1) {
          var only = list[0];
          Dedup.markMerged(only, [only]);
          if (only._dedup_orig) only._orig_only = true;
          out.push(only);
          continue;
        }
        var main = Dedup.pick(list, prefs, defq, tShift);
        Dedup.markMerged(main, list.slice());
        if (list.length > 1) {
          var sname = main.name;
          var cn = Utils.clearChannelName(sname);
          for (var si = 0; si < list.length; si++) {
            var nn = Utils.clearChannelName(list[si].name);
            if (nn && cn && nn.length < cn.length) {
              sname = list[si].name;
              cn = nn;
            }
          }
          if (sname != main.name) {
            main._name_original = main.name;
            main.name = sname;
          }
        }
        out.push(main);
      }
      return out;
    },
    qualityLabel: function qualityLabel(ch) {
      var parts = [Dedup.qlabel(ch._dedup_quality || 'normal')];
      if (ch._dedup_variant) parts.push(ch._dedup_variant);
      if (ch._dedup_shift) parts.push((ch._dedup_shift > 0 ? '+' : '') + ch._dedup_shift);
      if (ch._dedup_orig) parts.push('orig');
      return parts.join(' ');
    }
  });

  var Moves = {
    all: function all() {
      return Compat.object('iptv_channel_moves');
    },
    set: function set(channel, group) {
      var base = channel._dedup_base || (channel._dedup_info && channel._dedup_info.base) || (Dedup.info(channel.name) || {}).base;
      if (!base) return;
      var p = this.all();
      if (group) p[base] = group; else delete p[base];
      Compat.set('iptv_channel_moves', p);
    },
    remove: function remove(base) {
      var p = this.all();
      delete p[base];
      Compat.set('iptv_channel_moves', p);
    },
    removeAll: function removeAll() {
      Compat.set('iptv_channel_moves', {});
    },
    showSelect: function showSelect(chans) {
      var p = this.all();
      var keys = Object.keys(p);
      if (!keys.length) return Compat.noty(Lampa.Lang.translate('iptv_moves_empty'));
      var by_group = {};
      var order = [];
      keys.forEach(function (k) {
        var grp = p[k];
        if (!grp) return;
        var cname = k;
        if (Array.isArray(chans)) {
          for (var i = 0; i < chans.length; i++) {
            var b = chans[i]._dedup_base || (chans[i]._dedup_info && chans[i]._dedup_info.base) || (Dedup.info(chans[i].name) || {}).base;
            if (b == k) { cname = Utils.clearChannelName(chans[i].name) || chans[i].name; break; }
          }
        }
        if (!by_group[grp]) { by_group[grp] = []; order.push(grp); }
        by_group[grp].push({ title: cname, base: k });
      });
      var idx = {};
      for (var i = 0; i < AutoGroups.order.length; i++) idx[AutoGroups.order[i]] = i;
      order.sort(function (a, b) {
        var ao = AutoGroups.isAdultSub(a) ? 10000 + AutoGroups.adultOrderIdx(a) : (AutoGroups.isAdultGroup(a) ? 9999 : (idx[a] !== undefined ? idx[a] : 900));
        var bo = AutoGroups.isAdultSub(b) ? 10000 + AutoGroups.adultOrderIdx(b) : (AutoGroups.isAdultGroup(b) ? 9999 : (idx[b] !== undefined ? idx[b] : 900));
        if (ao !== bo) return ao - bo;
        return a < b ? -1 : a > b ? 1 : 0;
      });
      var fitems = order.map(function (folder) {
        return { title: folder, sub: Lampa.Lang.translate('iptv_cats_count') + ': ' + by_group[folder].length, folder: folder };
      });
      fitems.unshift({ title: Lampa.Lang.translate('iptv_moves_reset_all') + ' (' + keys.length + ')', resetall: true });
      Lampa.Select.show({
        title: Lampa.Lang.translate('iptv_moves_list'),
        items: fitems,
        onSelect: function onSelect(sel) {
          if (sel.resetall) {
            Moves.removeAll();
            Compat.noty(Lampa.Lang.translate('iptv_moves_reset_done'));
            if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
            return;
          }
          var list = by_group[sel.folder].slice();
          var citems = list.slice();
          if (list.length > 1) citems.unshift({ title: Lampa.Lang.translate('iptv_moves_reset_folder') + ' (' + list.length + ')', resetfolder: true });
          Lampa.Select.show({
            title: sel.folder,
            items: citems,
            onSelect: function onSelect(sel2) {
              if (sel2.resetfolder) {
                list.forEach(function (it) { Moves.remove(it.base); });
                Compat.noty(Lampa.Lang.translate('iptv_moves_reset_done'));
              } else {
                Moves.remove(sel2.base);
                Compat.noty(Lampa.Lang.translate('iptv_move_reset'));
              }
              if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
            },
            onBack: function onBack() {
              Moves.showSelect(chans);
            }
          });
        },
        onBack: function onBack() {
          var act = Lampa.Activity.active();
          if (act && act.component === 'iptv') Lampa.Controller.toggle('iptv_menu');
          else Lampa.Settings.create('iptv');
        }
      });
    },
    apply: function apply(channels) {
      var p = this.all();
      var keys = Object.keys(p);
      if (!keys.length) return channels;
      for (var i = 0; i < channels.length; i++) {
        var c = channels[i];
        var base = c._dedup_base || (c._dedup_info && c._dedup_info.base) || (Dedup.info(c.name) || {}).base;
        if (!base) continue;
        var g = p[base];
        if (!g) continue;
        c._moved_group = g;
        c.group = g;
        var _mm = Dedup.mergedOf(c);
        if (_mm) {
          for (var j = 0; j < _mm.length; j++) _mm[j].group = g;
        }
      }
      return channels;
    }
  };
  var favorites = [];

  var Favorites = function () {
    function Favorites() {
      _classCallCheck(this, Favorites);
    }

    _createClass(Favorites, null, [{
      key: "load",
      value: function load() {
        var _this = this;
        return new Promise(function (resolve, reject) {
          if (Utils.canUseDB()) {
            DB.getData('favorites').then(function (result) {
              favorites = result || [];
            })["finally"](resolve);
          } else {
            _this.nosuport();
            resolve();
          }
        });
      }
    }, {
      key: "nosuport",
      value: function nosuport() {
        favorites = Compat.array('iptv_favorite_channels');
      }
    }, {
      key: "list",
      value: function list() {
        return favorites;
      }
    }, {
      key: "key",
      value: function key() {
        return Lampa.Storage.get('iptv_favorite_save', 'url');
      }
    }, {
      key: "find",
      value: function find(favorite) {
        var _this2 = this;
        return favorites.find(function (a) {
          return a[_this2.key()] == favorite[_this2.key()];
        });
      }
    }, {
      key: "remove",
      value: function remove(favorite) {
        var _this3 = this;
        return new Promise(function (resolve, reject) {
          var find = favorites.find(function (a) {
            return a[_this3.key()] == favorite[_this3.key()];
          });
          if (find) {
            if (Utils.canUseDB()) {
              DB.deleteData('favorites', favorite[_this3.key()]).then(function () {
                Lampa.Arrays.remove(favorites, find);
                Sync.saveFavorites();
                resolve();
              })["catch"](reject);
            } else {
              Lampa.Arrays.remove(favorites, find);
              Sync.saveFavorites();
              Compat.set('iptv_favorite_channels', favorites);
              resolve();
            }
          } else reject();
        });
      }
    }, {
      key: "add",
      value: function add(favorite) {
        var _this4 = this;
        return new Promise(function (resolve, reject) {
          if (!favorites.find(function (a) {
            return a[_this4.key()] == favorite[_this4.key()];
          })) {
            Lampa.Arrays.extend(favorite, {
              view: 0,
              added: Date.now()
            });
            if (Utils.canUseDB()) {
              DB.addData('favorites', favorite[_this4.key()], favorite).then(function () {
                favorites.push(favorite);
                Sync.saveFavorites();
                resolve();
              })["catch"](reject);
            } else {
              favorites.push(favorite);
              Sync.saveFavorites();
              Compat.set('iptv_favorite_channels', favorites);
              resolve();
            }
          } else reject();
        });
      }
    }, {
      key: "update",
      value: function update(favorite) {
        var _this5 = this;
        return new Promise(function (resolve, reject) {
          if (favorites.find(function (a) {
            return a[_this5.key()] == favorite[_this5.key()];
          })) {
            Lampa.Arrays.extend(favorite, {
              view: favorite.view || 0,
              added: favorite.added || Date.now()
            });
            if (Utils.canUseDB()) DB.updateData('favorites', favorite[_this5.key()], favorite).then(resolve)["catch"](reject);else {
              Compat.set('iptv_favorite_channels', favorites);
              resolve();
            }
          } else reject();
        });
      }
    }, {
      key: "toggle",
      value: function toggle(favorite) {
        return this.find(favorite) ? this.remove(favorite) : this.add(favorite);
      }
    }]);

    return Favorites;
  }();
  var locked = [];

  var Locked = function () {
    function Locked() {
      _classCallCheck(this, Locked);
    }

    _createClass(Locked, null, [{
      key: "load",
      value: function load() {
        var _this = this;
        return new Promise(function (resolve, reject) {
          if (Utils.canUseDB()) {
            DB.getData('locked').then(function (result) {
              locked = result || [];
            })["finally"](resolve);
          } else {
            _this.nosuport();
            resolve();
          }
        });
      }
    }, {
      key: "nosuport",
      value: function nosuport() {
        locked = Compat.array('iptv_locked_channels');
      }
    }, {
      key: "list",
      value: function list() {
        return locked;
      }
    }, {
      key: "find",
      value: function find(key) {
        return locked.find(function (a) {
          return a == key;
        });
      }
    }, {
      key: "format",
      value: function format(type, element) {
        return type == 'channel' ? 'channel:' + element[Lampa.Storage.get('iptv_favorite_save', 'url')] : type == 'group' ? 'group:' + element : 'other:' + element;
      }
    }, {
      key: "remove",
      value: function remove(key) {
        return new Promise(function (resolve, reject) {
          var find = locked.find(function (a) {
            return a == key;
          });
          if (find) {
            if (Utils.canUseDB()) {
              DB.deleteData('locked', key).then(function () {
                Lampa.Arrays.remove(locked, find);
                Sync.saveLocked();
                resolve();
              })["catch"](reject);
            } else {
              Lampa.Arrays.remove(locked, find);
              Sync.saveLocked();
              Compat.set('iptv_locked_channels', locked);
              resolve();
            }
          } else reject();
        });
      }
    }, {
      key: "add",
      value: function add(key) {
        return new Promise(function (resolve, reject) {
          if (!locked.find(function (a) {
            return a == key;
          })) {
            if (Utils.canUseDB()) {
              DB.addData('locked', key, key).then(function () {
                locked.push(key);
                Sync.saveLocked();
                resolve();
              })["catch"](reject);
            } else {
              locked.push(key);
              Sync.saveLocked();
              Compat.set('iptv_locked_channels', locked);
              resolve();
            }
          } else reject();
        });
      }
    }, {
      key: "update",
      value: function update(key) {
        return new Promise(function (resolve, reject) {
          if (locked.find(function (a) {
            return a == key;
          })) {
            if (Utils.canUseDB()) DB.updateData('locked', key, key).then(resolve)["catch"](reject);else {
              Compat.set('iptv_locked_channels', locked);
              resolve();
            }
          } else reject();
        });
      }
    }, {
      key: "toggle",
      value: function toggle(key) {
        return this.find(key) ? this.remove(key) : this.add(key);
      }
    }]);

    return Locked;
  }();

  var DB;

  try {
    DB = new Lampa.DB('cub_iptv', ['playlist', 'params', 'epg', 'favorites', 'other', 'epg_channels', 'locked'], 6);
    DB.logs = true;
  } catch (e) {
    DB = {
      db: null,
      logs: false,
      openDatabase: function openDatabase() { return Promise.resolve(); },
      getData: function getData() { return Promise.resolve([]); },
      getDataAnyCase: function getDataAnyCase() { return Promise.resolve(null); },
      addData: function addData() { return Promise.resolve(); },
      updateData: function updateData() { return Promise.resolve(); },
      rewriteData: function rewriteData() { return Promise.resolve(); },
      deleteData: function deleteData() { return Promise.resolve(); }
    };
  }

  DB.openDatabase().then(function () {
    Favorites.load();
    Locked.load();
  })["catch"](function () {
    Favorites.nosuport();
    Locked.nosuport();
  });

  function fixParams(params_data) {
    var params = params_data || {};
    if (typeof params !== 'object' || params === null || Array.isArray(params)) params = {};
    if (typeof params.update === 'undefined') params.update = 'none';
    if (typeof params.update_time === 'undefined') params.update_time = Date.now();
    if (typeof params.loading === 'undefined') params.loading = 'cub';
    return params;
  }

  var Params = function () {
    function Params() {
      _classCallCheck(this, Params);
    }

    _createClass(Params, null, [{
      key: "get",
      value: function get(id) {
        return new Promise(function (resolve) {
          if (Utils.canUseDB()) {
            DB.getDataAnyCase('params', id).then(function (params) {
              resolve(fixParams(params));
            })["catch"](function () {
              resolve(fixParams(Lampa.Storage.get('iptv_playlist_params_' + id, '{}')));
            });
          } else {
            resolve(fixParams(Lampa.Storage.get('iptv_playlist_params_' + id, '{}')));
          }
        });
      }
    }, {
      key: "set",
      value: function set(id, params) {
        var fixed = fixParams(params);
        var json = null;
        try { json = JSON.stringify(fixed); } catch (e) {}
        if (!Params._sync_cache) Params._sync_cache = {};
        if (Params._sync_cache[id] !== json) {
          Sync.saveParams(id, fixed);
          Params._sync_cache[id] = json;
        }
        if (Utils.canUseDB()) {
          return DB.rewriteData('params', id, fixed);
        } else {
          return new Promise(function (resolve) {
            Compat.set('iptv_playlist_params_' + id, fixed);
            resolve();
          });
        }
      }
    }, {
      key: "value",
      value: function value(params, name) {
        return Lampa.Lang.translate('iptv_params_' + params[name]);
      }
    }]);

    return Params;
  }();
  function isValidPath(string) {
    return /^https?:\/\//i.test((string || '').trim());
  }

  function parseM3UString(str) {
    var list;
    var catchup;
    try {
      str = str.replace(/^\uFEFF/, '');
      str = str.replace(/tvg-rec="(\d+)"/g, 'catchup="default" catchup-days="$1"');
      list = Parser$1.parse(str);
    } catch (e) {
      return false;
    }
    if (!list || !list.items || !list.items.length) return false;
    var channels = [];
    if (list.header.raw && list.header.raw.indexOf('catchup') >= 0) {
      catchup = { days: 0, source: '', type: '' };
      var m_days = list.header.raw.match(/catchup-days="(\d+)"/);
      var m_type = list.header.raw.match(/catchup="([a-z]+)"/);
      var m_source = list.header.raw.match(/catchup-source="(.*?)"/);
      if (m_days) catchup.days = m_days[1];
      if (m_type) catchup.type = m_type[1];
      if (m_source) catchup.source = m_source[1];
    }
    for (var i = 0; i < list.items.length; i++) {
      var item = list.items[i];
      var channel = {
        id: item.tvg && item.tvg.id ? item.tvg.id : null,
        name: item.name.replace(/ \((\+\d+)\)/g, ' $1').replace(/\s+(\s|\u24EE|\u24D6|\u24E5|\u24DE|\u24C8|\u24D2|\u24CB|\u24C4)/g, ' ').trim(),
        logo: item.tvg && item.tvg.logo && item.tvg.logo.indexOf('http') == 0 ? item.tvg.logo : null,
        group: item.group.title,
        url: item.url,
        catchup: item.catchup,
        timeshift: item.timeshift,
        tvg: item.tvg
      };
      if (!item.catchup.type && catchup && item.raw.indexOf('catchup-enable="1"') >= 0) {
        channel.catchup = catchup;
      }
      if ((!channel.catchup || !channel.catchup.days) && item.timeshift) {
        var tsDays = parseInt(item.timeshift, 10);
        if (!isNaN(tsDays) && tsDays > 0) channel.catchup = { type: (item.catchup && item.catchup.type) || 'shift', days: tsDays > 30 ? Math.round(tsDays / 86400) : tsDays, source: (item.catchup && item.catchup.source) || '' };
      }
      channels.push(channel);
    }
    var result = {
      menu: [{ name: '', count: channels.length }],
      channels: channels
    };
    var groupCounts = {};
    for (var _i = 0; _i < channels.length; _i++) {
      var g = channels[_i].group;
      if (groupCounts[g]) {
        groupCounts[g].count++;
      } else {
        var entry = { name: g, count: 1 };
        groupCounts[g] = entry;
        result.menu.push(entry);
      }
    }
    return { name: '', playlist: result, secuses: true };
  }

  var Parser$1 = {};

  Parser$1.parse = function (content) {
    content = content.replace(/^\uFEFF/, '');
    var playlist = { header: {}, items: [] };
    var rawLines = content.split(/\r?\n/);
    if (!rawLines.length || !/^#EXTM3U/.test(rawLines[0])) throw new Error('Playlist is not valid');
    playlist.header = parseHeader({ index: 0, raw: rawLines[0] });
    var attrRx = /([a-zA-Z0-9_-]+)="([^"]*)"/g, cur = null;
    for (var idx = 1; idx < rawLines.length; idx++) {
      var str = rawLines[idx].trim();
      if (!str) continue;
      if (str.charCodeAt(0) === 35) {
        if (str.indexOf('#EXTINF:') === 0) {
          var attrs = {}, m, cIdx = str.indexOf(',');
          attrRx.lastIndex = 0;
          var meta = cIdx >= 0 ? str.slice(0, cIdx) : str;
          while ((m = attrRx.exec(meta)) !== null) attrs[m[1].toLowerCase()] = m[2];
          cur = {
            name: cIdx >= 0 ? str.slice(cIdx + 1).trim() : '',
            tvg: { id: attrs['tvg-id'] || '', name: attrs['tvg-name'] || '', logo: attrs['tvg-logo'] || '', url: attrs['tvg-url'] || '', rec: attrs['tvg-rec'] || '' },
            group: { title: attrs['group-title'] || '' },
            http: { referrer: '', 'user-agent': attrs['user-agent'] || '' },
            url: undefined, raw: attrs['catchup-enable'] === '1' ? 'catchup-enable="1"' : '', line: idx + 1,
            catchup: { type: attrs['catchup'] || '', days: attrs['catchup-days'] || '', source: attrs['catchup-source'] || '' },
            timeshift: attrs['timeshift'] || ''
          };
        } else if (cur && str.indexOf('#EXTVLCOPT:') === 0) {
          var oIdx = str.indexOf('=');
          if (oIdx > 11) {
            var k = str.slice(11, oIdx).trim().toLowerCase(), v = str.slice(oIdx + 1).replace(/"/g, '').trim();
            if (k === 'http-referrer') cur.http.referrer = v || cur.http.referrer;
            else if (k === 'http-user-agent') cur.http['user-agent'] = v || cur.http['user-agent'];
          }
        } else if (cur && str.indexOf('#EXTGRP:') === 0) {
          var g = str.slice(8).replace(/"/g, '').trim();
          if (g) cur.group.title = g;
        }
      } else if (cur) {
        var pIdx = str.indexOf('|'), url = pIdx >= 0 ? str.slice(0, pIdx) : str;
        if (url && isValidPath(url)) {
          cur.url = url;
          if (pIdx >= 0) {
            var ps = str.slice(pIdx + 1), ua = ps.match(/user-agent=([^&\s]*)/i), rf = ps.match(/referer=([^&\s]*)/i);
            if (ua && ua[1]) cur.http['user-agent'] = ua[1];
            if (rf && rf[1]) cur.http.referrer = rf[1];
          }
          playlist.items.push(cur); cur = null;
        }
      }
    }
    return playlist;
  };
  function parseHeader(line) {
    var supportedAttrs = ['x-tvg-url', 'url-tvg'];
    var attrs = {};

    for (var _i = 0, _supportedAttrs = supportedAttrs; _i < _supportedAttrs.length; _i++) {
      var attrName = _supportedAttrs[_i];
      var tvgUrl = line.raw.getAttribute(attrName);

      if (tvgUrl) {
        attrs[attrName] = tvgUrl;
      }
    }

    return {
      attrs: attrs,
      raw: line.raw
    };
  }

  function defStrProto(name, fn) {
    try { Object.defineProperty(String.prototype, name, { value: fn, enumerable: false, configurable: true, writable: true }); }
    catch (e) { try { String.prototype[name] = fn; } catch (e2) {} }
  }

  defStrProto('getName', function () {
    var line = this.split(/[\r\n]+/).shift();
    var i = line.indexOf(',');
    var name = i >= 0 ? line.slice(i + 1) : line;
    return (name || '').trim();
  });

  defStrProto('getAttribute', function (name) {
    var regex = new RegExp(name + '="(.*?)"', 'gi');
    var match = regex.exec(this);
    return match && match[1] ? match[1] : '';
  });

  defStrProto('getOption', function (name) {
    var regex = new RegExp(':' + name + '=(.*)', 'gi');
    var match = regex.exec(this);
    return match && match[1] && typeof match[1] === 'string' ? match[1].replace(/\"/g, '') : '';
  });

  defStrProto('getValue', function (name) {
    var regex = new RegExp(':(.*)', 'gi');
    var match = regex.exec(this);
    return match && match[1] && typeof match[1] === 'string' ? match[1].replace(/\"/g, '') : '';
  });

  defStrProto('getURL', function () {
    return this.split('|')[0] || '';
  });

  defStrProto('getParameter', function (name) {
    var params = this.replace(/^(.*)\|/, '');
    var regex = new RegExp(name + '=([^&\\s]*)', 'gi');
    var match = regex.exec(params);
    return match && match[1] ? match[1] : '';
  });

  var program_requests = {};
  var _epgMemCache = { data: {}, count: 0 };
  var _logoCache = (function () { try { var b = JSON.parse(sessionStorage.getItem('iptv_bad_logos') || '{}'); return { ok: {}, bad: b, count: Object.keys(b).length }; } catch (e) { return { ok: {}, bad: {}, count: 0 }; } })();
  var Api = function () {
    function Api() {
      _classCallCheck(this, Api);
    }

    _createClass(Api, null, [{
      key: "get",
      value: function get(method, catch_error) {
        var _this = this;
        return new Promise(function (resolve, reject) {
          var account = Compat.account();
          if (!account.token || !account.profile) return catch_error ? reject(Lampa.Lang.translate('account_login_failed')) : resolve();
          _this.network.silent(_this.api_url + method, resolve, catch_error ? reject : resolve, false, {
            headers: {
              token: account.token,
              profile: account.profile.id
            }
          });
        });
      }
    }, {
      key: "time",
      value: function time(call) {
        this.network.silent(this.api_url + 'time', call, function () {
          call({ time: Date.now() });
        });
      }
    }, {
      key: "m3u",
      value: function m3u(url) {
        var _this2 = this;
        return new Promise(function (resolve, reject) {
          var account = Compat.account();
          if (!account.token || !account.profile) return reject(Lampa.Lang.translate('account_login_failed'));
          _this2.network.timeout(20000);
          _this2.network["native"](url, function (str) {
            try {
              var file;
              try {
                file = new File([str], "playlist.m3u", { type: "text/plain" });
              } catch (e) {
                file = new Blob([str], { type: "text/plain" });
              }
              var formData = new FormData($('<form></form>')[0]);
              formData.append("file", file, "playlist.m3u");
              $.ajax({
                url: _this2.api_url + 'lampa',
                type: 'POST',
                data: formData,
                async: true,
                cache: false,
                contentType: false,
                timeout: 20000,
                enctype: 'multipart/form-data',
                processData: false,
                headers: {
                  token: account.token,
                  profile: account.profile.id
                },
                success: function success(j) {
                  if (j.secuses) resolve(j);else reject(Lampa.Lang.translate('account_export_fail_600') + ' (' + (j.text || j.message) + ')');
                },
                error: function error(e) {
                  e.from_error = 'M3U Function (Failed upload to CUB)';
                  reject(e);
                }
              });
            } catch (e) {
              e.from_error = 'M3U Function';
              reject(e);
            }
          }, function (e) {
            e.from_error = 'M3U Function (Failed to download file)';
            reject(e);
          }, false, {
            dataType: 'text'
          });
        });
      }
    }]);

    return Api;
  }();
  Object.assign(Api, {
    list: function list() {
      var _this3 = this;
      return new Promise(function (resolve, reject) {
        Promise.all([_this3.get('list'), DB.getDataAnyCase('playlist', 'list')]).then(function (result) {
          if (result[0]) DB.rewriteData('playlist', 'list', result[0]);
          var playlist = result[0] || result[1] || { list: [] };
          playlist.list = (playlist.list || []).concat(Compat.array('iptv_playlist_custom'));
          resolve(playlist);
        })["catch"](reject);
      });
    },
    m3uClient: function m3uClient(url) {
      var _this4 = this;
      return new Promise(function (resolve, reject) {
        var tryUrl = url;
        var upgraded = false;
        if (window.location.protocol === 'https:' && url.indexOf('http://') === 0) {
          upgraded = true;
          tryUrl = 'https://' + url.slice(7);
        }
        _this4.network.timeout(20000);
        var load = function load(requestUrl, isRetry) {
          _this4.network[window.god_enabled ? 'native' : 'silent'](requestUrl, function (str) {
            if (typeof str != 'string' || str.substr(0, 7).toUpperCase() !== "#EXTM3U") {
              return reject(Lampa.Lang.translate('iptv_request_error') + ' [M3UClient Function (The file is not M3U)]');
            }
            var result = parseM3UString(str);
            if (result) {
              resolve(result);
            } else {
              reject(Lampa.Lang.translate('iptv_parse_empty') + ' [M3UClient Function (Parsing m3u failed)]');
            }
          }, function (e) {
            if (!isRetry && upgraded) {
              load(url, true);
              return;
            }
            e = e || {};
            e.from_error = 'M3UClient Function (Failed to load)';
            reject(e);
          }, false, {
            dataType: 'text'
          });
        };
        load(tryUrl, false);
      });
    },
    playlist: function playlist(data) {
      var _this5 = this;
      var id = data.id;
      return new Promise(function (resolve, reject) {
        Promise.all([DB.getDataAnyCase('playlist', id), Params.get(id)]).then(function (result) {
          var playlist = result[0];
          var params = result[1];
          var sync_params = Sync.loadParams(id);
          if (sync_params) Lampa.Arrays.extend(params, sync_params);
          var sync_playlist = Sync.loadPlaylist(id);
          var sync_valid = sync_playlist && (sync_playlist.playlist ? !!sync_playlist.playlist.channels : !!(sync_playlist.channels || sync_playlist.menu));
          if (!playlist && sync_valid) return resolve(sync_playlist);
          if (data.text) {
            var parsed = parseM3UString(data.text);
            if (parsed) {
              if (params) params.update_time = Date.now();
              DB.rewriteData('playlist', id, parsed)["finally"](function () {
                Params.set(id, params)["finally"](resolve.bind(resolve, parsed));
              });
            } else reject('Playlist is not valid');
            return;
          }
          if (playlist && params) {
            var time = {
              'always': 0,
              'hour': 1000 * 60 * 60,
              'hour12': 1000 * 60 * 60 * 12,
              'day': 1000 * 60 * 60 * 24,
              'week': 1000 * 60 * 60 * 24 * 7,
              'none': 0
            };
            if (params.update_time + (time[params.update] || 0) > Date.now() || params.update == 'none') return resolve(playlist);
          }
          var secuses = function secuses(result) {
            Sync.savePlaylist(id, result);
            DB.rewriteData('playlist', id, result)["finally"](function () {
              if (params) params.update_time = Date.now();
              Sync.saveParams(id, params);
              Params.set(id, params)["finally"](resolve.bind(resolve, result));
            });
          };
          var error = function error(e) {
            playlist ? resolve(playlist) : reject(e);
          };
          if ((params && params.loading == 'lampa') || data.custom) {
            _this5[Compat.logged() ? 'm3u' : 'm3uClient'](data.url).then(secuses)["catch"](error);
          } else {
            _this5.get('playlist/' + id, true).then(secuses)["catch"](function () {
              _this5.m3u(data.url).then(secuses)["catch"](error);
            });
          }
        })["catch"](function (e) {
          e.from_error = 'Playlist Function (Something went wrong)';
          reject(e);
        });
      });
    },
    program: function program(data) {
      var _this6 = this;
      var mem_id = String(data.tvg && data.tvg.id ? data.tvg.id : (data.channel_id || data.name || '')) + '@' + Math.floor((data.time || 0) / 3600000);
      var mem_entry = _epgMemCache.data[mem_id];
      if (mem_entry && (Date.now() - mem_entry.ts < 600000)) return Promise.resolve(mem_entry.list);
      var req_key = mem_id + '/' + data.time;
      if (program_requests[req_key]) return program_requests[req_key];
      var keys = [];
      var push_key = function push_key(k) {
        k = (k || '').toLowerCase().replace(/^\uFEFF/, '').replace(/["'`]/g, '').replace(/\s+/g, ' ').trim();
        if (k && keys.indexOf(k) < 0) keys.push(k);
      };
      if (data.tvg && data.tvg.name) push_key(data.tvg.name);
      push_key(data.name);
      push_key(Utils.clearChannelName(data.name));
      var pr = new Promise(function (resolve, reject) {
        var days = Compat.field('iptv_guide_custom') ? Compat.field('iptv_guide_save') : 3;
        var tvg_id = data.tvg && data.tvg.id ? data.tvg.id : data.channel_id;
        var loadCUB = function loadCUB() {
          var id = Compat.field('iptv_guide_custom') ? tvg_id : data.channel_id;
          _this6.network.timeout(5000);
          _this6.network.silent(_this6.api_url + 'program/' + data.channel_id + '/' + data.time + '?full=true', function (result) {
            var program = result && result.program ? result.program : [];
            DB.rewriteData('epg', id, program)["finally"](resolve.bind(resolve, program));
          }, function (a) {
            if (a && a.status == 500) DB.rewriteData('epg', id, [])["finally"](resolve.bind(resolve, []));else reject();
          });
        };
        var loadEPG = function loadEPG(id, call) {
          DB.getDataAnyCase('epg', id, 60 * 24 * days).then(function (epg) {
            if (epg) resolve(epg);else call();
          }, function () {
            call();
          });
        };
        if (tvg_id) {
          loadEPG(tvg_id, function () {
            var tryKey = function tryKey(i) {
              if (i >= keys.length) return loadCUB();
              DB.getDataAnyCase('epg_channels', keys[i]).then(function (gu) {
                if (gu) loadEPG(gu.id, loadCUB);else tryKey(i + 1);
              }, function () {
                tryKey(i + 1);
              });
            };
            tryKey(0);
          });
        } else reject();
      });
      program_requests[req_key] = pr.then(function (res) {
        if (mem_id && Array.isArray(res)) {
          if (_epgMemCache.count > 500) { _epgMemCache = { data: {}, count: 0 }; }
          _epgMemCache.data[mem_id] = { list: res, ts: Date.now() };
          _epgMemCache.count++;
        }
        return res;
      });
      program_requests[req_key]["catch"](function () {})["finally"](function () {
        delete program_requests[req_key];
      });
      return program_requests[req_key];
    }
  });

  _defineProperty(Api, "network", new Lampa.Reguest());
  _defineProperty(Api, "api_url", Lampa.Utils.protocol() + ((Lampa.Manifest && Lampa.Manifest.cub_domain) || 'cub.rip') + '/api/iptv/');
  var Pilot = function () {
    function Pilot() {
      _classCallCheck(this, Pilot);
    }

    _createClass(Pilot, null, [{
      key: "notebook",
      value: function notebook(param_name, param_set) {
        var book = Lampa.Storage.get('iptv_pilot_book', '{}');
        if (!book || typeof book !== 'object' || Array.isArray(book)) book = {};
        if (typeof book.playlist === 'undefined') book.playlist = '';
        if (typeof book.channel === 'undefined') book.channel = -1;
        if (typeof book.category === 'undefined') book.category = '';
        if (typeof param_set !== 'undefined') {
          book[param_name] = param_set;
          Compat.set('iptv_pilot_book', book);
        } else return book[param_name];
      }
    }]);

    return Pilot;
  }();

  var PlaylistItem = function () {
    function PlaylistItem(playlist) {
      var _this = this;
      _classCallCheck(this, PlaylistItem);
      this.playlist = playlist;
      this.item = Lampa.Template.js('cub_iptv_playlist_item');
      this.footer = this.item.find('.iptv-playlist-item__footer');
      this.params = {};
      Params.get(playlist.id).then(function (params) {
        _this.params = params;
        _this.drawFooter();
      });
      var name = playlist.name || '---';
      this.item.find('.iptv-playlist-item__url').text(playlist.text ? Lampa.Lang.translate('iptv_playlist_text_playlist') : playlist.url);
      this.item.find('.iptv-playlist-item__name-text').text(name);
      this.item.find('.iptv-playlist-item__name-ico span').text(name.slice(0, 1).toUpperCase());
      this.item.on('hover:long', this.displaySettings.bind(this)).on('hover:enter', function () {
        if (_this.deleted) return;
        Pilot.notebook('playlist', playlist.id);
        DB.rewriteData('playlist', 'active', playlist.id)["finally"](function () {
          _this.listener.send('channels-load', playlist);
        });
      });
      this.item.on('update', function () {
        Params.get(playlist.id).then(function (params) {
          _this.params = params;
          _this.drawFooter();
        });
      });
    }

    _createClass(PlaylistItem, [{
      key: "displaySettings",
      value: function displaySettings() {
        var _this2 = this;
        if (this.deleted) return;
        var params = {
          update: ['always', 'hour', 'hour12', 'day', 'week', 'none'],
          loading: ['cub', 'lampa']
        };
        var menu = [{
          title: Lampa.Lang.translate('iptv_update'),
          subtitle: Params.value(this.params, 'update'),
          name: 'update'
        }, {
          title: Lampa.Lang.translate('iptv_loading'),
          subtitle: Params.value(this.params, 'loading'),
          name: 'loading'
        }, {
          title: Lampa.Lang.translate('iptv_remove_cache'),
          subtitle: Lampa.Lang.translate('iptv_remove_cache_descr')
        }];

        if (this.playlist.custom) {
          menu = menu.concat([{
            title: Lampa.Lang.translate('more'),
            separator: true
          }, {
            title: Lampa.Lang.translate('iptv_playlist_change_name'),
            name: 'change',
            value: 'name'
          }, this.playlist.text ? {
            title: Lampa.Lang.translate('extensions_change_link'),
            name: 'change',
            value: 'text'
          } : {
            title: Lampa.Lang.translate('extensions_change_link'),
            name: 'change',
            value: 'url'
          }, {
            title: Lampa.Lang.translate('extensions_remove'),
            name: 'delete'
          }]);
        }

        Lampa.Select.show({
          title: Lampa.Lang.translate('title_settings'),
          items: menu,
          onSelect: function onSelect(a) {
            if (a.name == 'change') {
              Lampa.Input.edit({
                title: Lampa.Lang.translate('iptv_playlist_add_set_' + a.value),
                free: true,
                nosave: true,
                value: _this2.playlist[a.value]
              }, function (value) {
                if (value) {
                  var list = Compat.array('iptv_playlist_custom');
                  var item = list.find(function (n) { return n.id == _this2.playlist.id; });
                  if (item && item[a.value] !== value) {
                    item[a.value] = value;
                    _this2.playlist[a.value] = value;
                    Compat.set('iptv_playlist_custom', list);
                    _this2.item.find('.iptv-playlist-item__' + (a.value == 'name' ? 'name-text' : 'url')).text(a.value == 'text' ? Lampa.Lang.translate('iptv_playlist_text_playlist') : value);
                    Compat.noty(Lampa.Lang.translate('iptv_playlist_' + a.value + '_changed'));
                  }
                }
                Lampa.Controller.toggle('content');
              });
            } else if (a.name == 'delete') {
              Lampa.Modal.open({
                title: '',
                align: 'center',
                html: $('<div class="about">' + Lampa.Lang.translate('iptv_confirm_delete_playlist') + '</div>'),
                buttons: [{
                  name: Lampa.Lang.translate('settings_param_no'),
                  onSelect: function onSelect() {
                    Lampa.Modal.close();
                    Lampa.Controller.toggle('content');
                  }
                }, {
                  name: Lampa.Lang.translate('settings_param_yes'),
                  onSelect: function onSelect() {
                    var list = Compat.array('iptv_playlist_custom');
                    Lampa.Arrays.remove(list, list.find(function (n) { return n.id == _this2.playlist.id; }));
                    Compat.set('iptv_playlist_custom', list);
                    Compat.noty(Lampa.Lang.translate('iptv_playlist_deleted'));
                    Lampa.Modal.close();
                    Lampa.Controller.toggle('content');
                    _this2.item.css('opacity', 0.3);
                    _this2.deleted = true;
                  }
                }]
              });
            } else if (a.name) {
              var keys = params[a.name];
              var items = [];
              keys.forEach(function (k) {
                items.push({
                  title: Lampa.Lang.translate('iptv_params_' + k),
                  selected: _this2.params[a.name] == k,
                  value: k
                });
              });
              Lampa.Select.show({
                title: Lampa.Lang.translate('title_settings'),
                items: items,
                onSelect: function onSelect(b) {
                  _this2.params[a.name] = b.value;
                  Params.set(_this2.playlist.id, _this2.params).then(_this2.drawFooter.bind(_this2))["catch"](function (e) {
                    Compat.noty(e);
                  })["finally"](_this2.displaySettings.bind(_this2));
                },
                onBack: _this2.displaySettings.bind(_this2)
              });
            } else {
              _logoCache = { ok: {}, bad: {}, count: 0 }; try { sessionStorage.removeItem('iptv_bad_logos'); } catch (e) {} DB.deleteData('playlist', _this2.playlist.id)["finally"](function () {
                Compat.noty(Lampa.Lang.translate('iptv_cache_clear'));
              });
              Lampa.Controller.toggle('content');
            }
          },
          onBack: function onBack() {
            Lampa.Controller.toggle('content');
          }
        });
      }
    }, {
      key: "drawFooter",
      value: function drawFooter() {
        var _this3 = this;
        this.footer.removeClass('hide');
        function label(where, name, value) {
          var leb_div = document.createElement('div');
          var leb_val = document.createElement('span');
          leb_div.addClass('iptv-playlist-item__label');
          if (name) leb_div.text(name + ' - ');
          leb_val.text(value);
          leb_div.append(leb_val);
          where.append(leb_div);
        }
        DB.getDataAnyCase('playlist', 'active').then(function (active) {
          var details_left = _this3.item.find('.details-left').empty();
          var details_right = _this3.item.find('.details-right').empty();
          if (active && active == _this3.playlist.id) label(details_left, '', Lampa.Lang.translate('iptv_active'));
          label(details_left, Lampa.Lang.translate('iptv_update'), Params.value(_this3.params, 'update'));
          label(details_left, Lampa.Lang.translate('iptv_loading'), Params.value(_this3.params, 'loading'));
          label(details_right, Lampa.Lang.translate('iptv_updated'), Lampa.Utils.parseTime(_this3.params.update_time).briefly);
        });
      }
    }, {
      key: "render",
      value: function render() {
        return this.item;
      }
    }]);

    return PlaylistItem;
  }();
  var Playlist = function () {
    function Playlist(listener) {
      _classCallCheck(this, Playlist);
      this.listener = listener;
      this.html = Lampa.Template.js('cub_iptv_list');
      this.scroll = new Lampa.Scroll({
        mask: true,
        over: true
      });
      this.html.find('.iptv-list__title').text(Lampa.Lang.translate('iptv_select_playlist'));
      this.html.find('.iptv-list__items').append(this.scroll.render(true));
    }

    _createClass(Playlist, [{
      key: "item",
      value: function item(data) {
        var _this = this;
        var item = new PlaylistItem(data);
        item.listener = this.listener;
        var elem = item.render();
        elem.on('hover:focus', function () {
          _this.last = elem;
          _this.scroll.update(_this.last);
        }).on('hover:hover hover:touch', function () {
          _this.last = elem;
          Navigator.focused(elem);
        });
        return item;
      }
    }, {
      key: "list",
      value: function list(playlist) {
        var _this2 = this;
        this.scroll.clear();
        this.scroll.reset();
        this.html.find('.iptv-list__text').html(Lampa.Lang.translate('iptv_select_playlist_text'));
        var add = Lampa.Template.js('cub_iptv_list_add_custom');
        add.find('.iptv-playlist-item__title').text(Lampa.Lang.translate('iptv_playlist_add_new'));
        add.on('hover:enter', function () {
          Lampa.Input.edit({
            title: Lampa.Lang.translate('iptv_playlist_add_set_url'),
            free: true,
            nosave: true,
            value: ''
          }, function (value) {
            if (value) {
              var data;
              if (value.indexOf('#EXTM3U') >= 0) {
                data = { id: Lampa.Utils.uid(), custom: true, text: value, name: '' };
              } else {
                data = { id: Lampa.Utils.uid(), custom: true, url: value, name: '' };
              }
              Compat.storageAdd('iptv_playlist_custom', data);
              var item = _this2.item(data);
              add.parentNode.insertBefore(item.render(), add.nextSibling);
            }
            Lampa.Controller.toggle('content');
          });
        });
        add.on('hover:focus', function () {
          _this2.last = add;
          _this2.scroll.update(_this2.last);
        });
        this.scroll.append(add);
        playlist.list.slice().reverse().forEach(function (data) {
          var item = _this2.item(data);
          _this2.scroll.append(item.render());
        });
        this.listener.send('display', this);
      }
    }, {
      key: "main",
      value: function main() {
        Api.list().then(this.list.bind(this))["catch"](this.empty.bind(this));
      }
    }, {
      key: "load",
      value: function load() {
        var _this3 = this;
        Promise.all([Api.list(), DB.getDataAnyCase('playlist', 'active')]).then(function (result) {
          var playlist = result[0];
          var active = result[1] || Pilot.notebook('playlist');
          if (playlist) {
            if (active) {
              var find = playlist.list.find(function (l) { return l.id == active; });
              if (find) {
                _this3.listener.send('channels-load', find);
              } else _this3.list(playlist);
            } else _this3.list(playlist);
          } else _this3.empty();
        })["catch"](this.empty.bind(this));
      }
    }, {
      key: "empty",
      value: function empty() {
        this.scroll.clear();
        this.scroll.reset();
        this.html.find('.iptv-list__text').html(Lampa.Lang.translate('iptv_playlist_empty'));
        var empty = Lampa.Template.js('cub_iptv_list_empty');
        empty.find('.iptv-list-empty__text').html(Lampa.Lang.translate('empty_title'));
        this.scroll.append(empty);
        this.listener.send('display', this);
      }
    }, {
      key: "toggle",
      value: function toggle() {
        var _this4 = this;
        Lampa.Controller.add('iptv_playlist', {
          toggle: function toggle() {
            Lampa.Controller.collectionSet(_this4.html);
            Lampa.Controller.collectionFocus(_this4.last, _this4.html);
          },
          left: function left() {
            Lampa.Controller.toggle('menu');
          },
          down: Navigator.move.bind(Navigator, 'down'),
          up: function up() {
            if (Navigator.canmove('up')) Navigator.move('up');else Lampa.Controller.toggle('head');
          },
          back: function back() {
            Lampa.Activity.backward();
          }
        });
        Lampa.Controller.toggle('iptv_playlist');
      }
    }, {
      key: "render",
      value: function render() {
        return this.html;
      }
    }, {
      key: "destroy",
      value: function destroy() {
        this.scroll.destroy();
        this.html.remove();
      }
    }]);

    return Playlist;
  }();
  var Icons = function () {
    function Icons(listener) {
      var _this = this;
      _classCallCheck(this, Icons);
      this.listener = listener;
      this.icon_items = [];
      this._imgs = [];
      this.listener.follow('update-channel-icon', function (channel) {
        for (var i = 0; i < _this.icon_items.length; i++) {
          var entry = _this.icon_items[i];
          if (entry.channel === channel) _this.icon(entry.item, entry.channel);
        }
      });
      this.position = 0;
      this.scroll = new Lampa.Scroll({
        mask: !window.iptv_mobile,
        over: true,
        end_ratio: 2,
        horizontal: false
      });
      this.html = document.createElement('div');
      this.html.addClass('iptv-channels');
      this.scroll.append(this.html);
      if (!window.iptv_mobile) this.scroll.minus();

      this.scroll.onEnd = function () {
        _this.position++;
        _this.next();
      };

      this.listener.follow('icons-load', function (data) {
        try {
          _this.clearImgs();
          _this.icons = data.icons;
          _this.icon_items = [];

          if (data.menu.favorites) {
            _this.icons.sort(function (a, b) {
              var ta = a.added || 0;
              var tb = b.added || 0;
              return ta < tb ? -1 : ta > tb ? 1 : 0;
            });
            _this.sort();
          } else {
            Filters.sort(_this.icons);
          }

          if (_this.scroll) {
            var needHoriz = false;
            if (typeof _this.scroll.horizontal !== 'undefined') _this.scroll.horizontal = needHoriz;
            if (_this.scroll.render) {
              var sEl = _this.scroll.render(true);
              sEl.toggleClass('scroll--horizontal', needHoriz);
            }
          }
          _this.icons_clone = _this.icons.slice();var expDet = document.querySelector('.iptv-content__details.is-expanded');if (expDet) expDet.classList.remove('is-expanded');
          _this.html.empty();
          _this.scroll.reset(); var cw = document.querySelector('.iptv-content__channels'); if (cw) cw.scrollTop = 0;
          _this.position = 0;
          _this.last = false;
          _this.next();

          var channel = Pilot.notebook('channel');
          if (channel >= 0 && channel < _this.icons.length && !window.cub_iptv_no_autoplay) {
            setTimeout(function () {
              _this.listener.send('play', {
                position: channel,
                total: _this.icons.length
              });
            }, 1000);
          }
        } catch (e) { console.error('IPTV: icons-load', e); }
      });
    }

    _createClass(Icons, [{
      key: "clearImgs",
      value: function clearImgs() {
        if (!this._imgs) return;
        for (var i = 0; i < this._imgs.length; i++) {
          try {
            this._imgs[i].onload = null;
            this._imgs[i].onerror = null;
            this._imgs[i].src = '';
          } catch (e) {}
        }
        this._imgs = [];
      }
    }, {
      key: "sort",
      value: function sort() {
        var sort_type = Compat.field('iptv_favorite_sort');
        if (Compat.premium() && sort_type !== 'add') {
          this.icons.sort(function (a, b) {
            if (sort_type == 'name') {
              if (!a._sort_tokens) a._sort_tokens = Filters.sortTokens(a.name);if (!b._sort_tokens) b._sort_tokens = Filters.sortTokens(b.name);return Filters.cmpTokens(a._sort_tokens, b._sort_tokens);
            } else if (sort_type == 'view') {
              var va = a.view || 0;
              var vb = b.view || 0;
              return va < vb ? 1 : va > vb ? -1 : 0;
            }
            return 0;
          });
        }
      }
    }, {
      key: "active",
      value: function active(item) {
        var active = this.html.find('.active');
        if (active) active.removeClass('active');
        item.addClass('active');
      }
    }, {
      key: "icon",
      value: function icon(item, element) {
        var icons = item.find('.iptv-channel__icons');
        icons.empty();
        if (Favorites.find(element)) icons.append(Lampa.Template.js('cub_iptv_icon_fav'));
        if (Locked.find(Locked.format('channel', element))) icons.append(Lampa.Template.js('cub_iptv_icon_lock'));
      }
    }]);

    return Icons;
  }();
  Object.assign(Icons.prototype, {
    next: function next() {
      var _this2 = this;
      var views = 25;
      var start = this.position * views;
      this.icons.slice(start, start + views).forEach(function (element, index) {
        delete element.target;
        var item = document.createElement('div');
        var body = document.createElement('div');
        var img = document.createElement('img');
        var chn = document.createElement('div');
        var icn = document.createElement('div');
        var position = start + index;
        chn.text('' + (position + 1));
        item.addClass('iptv-channel selector layer--visible layer--render');
        body.addClass('iptv-channel__body');
        img.addClass('iptv-channel__ico');
        chn.addClass('iptv-channel__chn');
        icn.addClass('iptv-channel__icons');
        body.append(img);
        item.append(body);
        item.append(chn);
        item.append(icn);

        _this2.icon(item, element);
        _this2.icon_items.push({ item: item, channel: element, name: element.name });
        _this2._imgs.push(img);

        item.on("visible", function () {
          if (item._rendered) return; item._rendered = true;
          var mode = Compat.field("iptv_card_design", "adaptive_lite");
          var logoBox = document.createElement("div"); logoBox.addClass("iptv-channel__logo-box");
          var info = document.createElement("div"); info.addClass("iptv-channel__info");
          var titleRow = document.createElement("div"); titleRow.addClass("iptv-channel__title-row");
          var text = document.createElement("div"); text.addClass("iptv-channel__name"); text.text(Utils.clear(element.name)); titleRow.append(text);
          var q = element._dedup_quality || "", hd = Utils.isHD(element.name);
          if (q === "uhd" || q === "fhd" || q === "hd" || hd || Filters.isHD(element)) {
            var badge = document.createElement("span"); badge.addClass("iptv-channel__badge");
            var bText = q === "uhd" ? "4K" : q === "fhd" ? "FHD" : (hd || "HD").toUpperCase();
            if (element._dedup_variant === "50") bText += " 50";
            badge.text(bText); titleRow.append(badge);
          }
          if (Utils.hasArchive(element)) { var recBadge = document.createElement("span"); recBadge.addClass("iptv-channel__badge is-rec"); recBadge.text("REC"); titleRow.append(recBadge); }
          var progEl = document.createElement("div"); progEl.addClass("iptv-channel__prog"); progEl.text(Lampa.Lang.translate("iptv_noprogram"));
          var progressWrap = document.createElement("div"); progressWrap.addClass("iptv-channel__progress");
          var progressFill = document.createElement("div"); progressWrap.append(progressFill);
          info.append(titleRow); info.append(progEl);
          img.onerror = function () {
            img.style.display = "none";
            var rawClean = Utils.clearChannelName(element.name).replace(/\b(4k|uhd|hdr|fhd|hd|sd|orig|50|old|ua|us|uk|tr|de|pl|es|it|pt|rs|gr|kz|pk|cn|jp|fr|nl|se|hu|cz|ro|bg|az|am|by)\b/gi, "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
            var brand = "", topic = rawClean;
            var bm = rawClean.match(/^(BCU|Liberty|CineMan|BOX|MM|VF|VeleS|Venera\.TV|Yosso TV|Yosso|Z!|Tviksel|StrahTV|Citrus|Magic|Eye|Fresh|TOP|PG|MS|MYTV|Setanta|Eurosport|Матч!|Матч|Viju\+|Viju|Amedia|Bridge)\s+(.+)$/i);
            if (bm) { brand = bm[1].toUpperCase().replace(".TV", ""); topic = bm[2].trim(); }
            var words = topic.replace(/[^a-zа-яё0-9\s]/gi, " ").trim().split(/\s+/).filter(Boolean);
            var abbr = words.length >= 2 ? (words[0][0] + words[1][0]).toUpperCase() : (words.length === 1 ? words[0].slice(0, words[0].length <= 3 ? 3 : 2).toUpperCase() : "TV");
            var hash = 0; for (var h = 0; h < rawClean.length; h++) hash = rawClean.charCodeAt(h) + ((hash << 5) - hash);
            var pal = ["linear-gradient(135deg,#2b5876,#4e4376)","linear-gradient(135deg,#134e5e,#71b280)","linear-gradient(135deg,#3a1c71,#d76d77)","linear-gradient(135deg,#0f2027,#2c5364)","linear-gradient(135deg,#4b6cb7,#182848)","linear-gradient(135deg,#8e2de2,#4a00e0)","linear-gradient(135deg,#c31432,#240b36)","linear-gradient(135deg,#1d4350,#a43931)"];
            logoBox.style.background = pal[Math.abs(hash) % pal.length]; logoBox.addClass("is-fallback");
            if (brand) { var bEl = document.createElement("div"); bEl.addClass("iptv-channel__brand"); bEl.text(brand); logoBox.append(bEl); }
            var simb = document.createElement("div"); simb.addClass("iptv-channel__simb"); simb.text(abbr); logoBox.append(simb);
          };
          img.decoding = "async";
          var origErr = img.onerror;
          img.onerror = function () {
            if (element.logo && !_logoCache.bad[element.logo]) {
              if (_logoCache.count > 1000) { _logoCache = { ok: {}, bad: {}, count: 0 }; try { sessionStorage.removeItem('iptv_bad_logos'); } catch (e) {} }
              _logoCache.bad[element.logo] = 1; _logoCache.count++; try { sessionStorage.setItem('iptv_bad_logos', JSON.stringify(_logoCache.bad)); } catch (e) {}
            }
            origErr();
          };
          img.onload = function () {
            if (element.logo && !_logoCache.ok[element.logo]) {
              if (_logoCache.count > 1000) { _logoCache = { ok: {}, bad: {}, count: 0 }; try { sessionStorage.removeItem('iptv_bad_logos'); } catch (e) {} }
              _logoCache.ok[element.logo] = 1; _logoCache.count++;
            }
            item.addClass("loaded"); logoBox.append(img);
          };
          var frag = document.createDocumentFragment(); frag.appendChild(logoBox); frag.appendChild(info); body.appendChild(frag); item.append(progressWrap);
          if ((mode === "apple" || mode === "large" || mode === "adaptive_pro") && (element.id || (element.tvg && element.tvg.id))) {
            setTimeout(function () { if (!item.parentNode) return; Api.program({ name: element.name, channel_id: element.id, time: EPG.time(element), tvg: element.tvg }).then(function (p) { if (!item.parentNode) return;
              if (p && p.length) {
                var np = p[EPG.position(element, p)];
                if (np) { progEl.text(Utils.clear(np.title)); progEl.addClass("has-prog"); var pct = EPG.timeline(element, np); if (pct > 0 && pct <= 100) { progressWrap.addClass("visible"); progressFill.style.width = pct + "%"; } }
              }
            })["catch"](function () {}); }, 140);
          }
          if (element.logo && !_logoCache.bad[element.logo]) { if (_logoCache.ok[element.logo]) { item.addClass("loaded"); logoBox.append(img); } img.src = element.logo; } else img.onerror();
        });
        item.on('hover:focus', function () {
          _this2.active(item);
          if (!window.iptv_mobile) _this2.scroll.update(item);
          if (_this2.last !== item) _this2.listener.send('details-load', element);
          _this2.last = item;
        }).on('hover:hover hover:touch', function () {
          if (window.iptv_mobile && _this2.last !== item) item._firstTapTs = Date.now();
          Navigator.focused(item);
          _this2.active(item);
          if (_this2.last !== item) _this2.listener.send('details-load', element);
          _this2.last = item;
        }).on('hover:long', function () {
          Lampa.Select.show({
            title: Lampa.Lang.translate('title_action'),
            items: (function () {
              var items = [{
                title: Lampa.Lang.translate(Favorites.find(element) ? 'iptv_remove_fav' : 'iptv_add_fav'),
                type: 'favorite'
              }, {
                title: Lampa.Lang.translate(Locked.find(Locked.format('channel', element)) ? 'iptv_channel_unlock' : 'iptv_channel_lock'),
                type: 'locked'
              }, {
                title: Lampa.Lang.translate(HDMark.find(element) ? 'iptv_hd_mark_remove' : 'iptv_hd_mark_add'),
                type: 'hdmark'
              }];
              if (Dedup.mergedOf(element) && Dedup.mergedOf(element).length) {
                items.push({ title: Lampa.Lang.translate('iptv_quality_select') + ' (' + Dedup.qualityLabel(element) + ')', type: 'quality' });
              }
              items.push({ title: Lampa.Lang.translate('iptv_channel_hide'), type: 'hch' });
              items.push({ title: Lampa.Lang.translate('iptv_move_select'), type: 'move' });
              return items;
            })(),
            onSelect: function onSelect(a) {
              _this2.toggle();
              if (a.type == 'favorite') {
                Favorites.toggle(element)["finally"](function () {
                  _this2.icon(item, element);
                  _this2.listener.send('update-favorites');
                });
              } else if (a.type == 'locked') {
                if (Compat.ver() >= 204) {
                  if (Locked.find(Locked.format('channel', element))) {
                    Compat.parental(function () {
                      _this2.toggle();
                      Locked.remove(Locked.format('channel', element))["finally"](function () {
                        _this2.icon(item, element);
                      });
                    }, _this2.toggle.bind(_this2));
                  } else {
                    Locked.add(Locked.format('channel', element))["finally"](function () {
                      _this2.icon(item, element);
                    });
                  }
                } else {
                  Compat.noty(Lampa.Lang.translate('iptv_need_update_app'));
                }
              } else if (a.type == 'hdmark') {
                HDMark.toggle(element);
                Compat.noty(Lampa.Lang.translate(HDMark.find(element) ? 'iptv_hd_mark_added' : 'iptv_hd_mark_removed'));
                if (Compat.field('iptv_only_hd', false)) Filters.reload();
              } else if (a.type == 'quality') {
                var _all = [{ ch: element, cur: true }].concat((Dedup.mergedOf(element) || []).filter(function (m) {
                  return m.url !== element.url;
                }).map(function (m) {
                  return { ch: m, cur: false };
                }));
                _all.sort(function (x, y) {
                  var d = Dedup.qrank(y.ch._dedup_quality) - Dedup.qrank(x.ch._dedup_quality);
                  if (d) return d;
                  var vx = parseInt(x.ch._dedup_variant, 10) || 900000;
                  var vy = parseInt(y.ch._dedup_variant, 10) || 900000;
                  if (vx != vy) return vx - vy;
                  var sx = x.ch._dedup_shift || 0;
                  var sy = y.ch._dedup_shift || 0;
                  if (sx != sy) return sx - sy;
                  return 0;
                });
                var qitems = _all.map(function (it) {
                  var t = Dedup.qualityLabel(it.ch);
                  return {
                    title: it.cur ? t + ' — ' + Lampa.Lang.translate('iptv_quality_current') : t,
                    sub: it.cur ? Lampa.Lang.translate('iptv_quality_current') : '',
                    subtitle: it.cur ? Lampa.Lang.translate('iptv_quality_current') : '',
                    url: it.ch.url
                  };
                });
                Lampa.Select.show({
                  title: Lampa.Lang.translate('iptv_quality_select'),
                  items: qitems,
                  onSelect: function onSelect(sel) {
                    _this2.toggle();
                    QualityPref.set(element._dedup_base, sel.url == element.url ? '' : sel.url);
                    Compat.noty(Lampa.Lang.translate('iptv_quality_changed'));
                    if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
                  },
                  onBack: _this2.toggle.bind(_this2)
                });
              } else if (a.type == 'hch') {
                HiddenChannels.hide(element);
                Compat.noty(Lampa.Lang.translate('iptv_channel_hidden_noty'));
                if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
              } else if (a.type == 'move') {
                var autoOn = Compat.field('iptv_auto_groups', true) !== false;
                var baseList = autoOn ? AutoGroups.order.slice(1) : CatCache.order.filter(function (g) { return g && !AutoGroups.isAdultGroup(g) && !AutoGroups.isAdultSub(g); });
                var targets = [Lampa.Lang.translate('iptv_move_auto')].concat(baseList);
                var srcg = element._group_original || '';
                if (srcg && targets.indexOf(srcg) < 0) targets.push(srcg);
                var mitems = targets.map(function (g) {
                  var isAuto = g == Lampa.Lang.translate('iptv_move_auto');
                  var target = isAuto ? '' : g;
                  var cur = isAuto ? !element._moved_group : element._moved_group == g;
                  return { title: g, sub: cur ? Lampa.Lang.translate('iptv_quality_current') : '', subtitle: cur ? Lampa.Lang.translate('iptv_quality_current') : '', group: target, auto: isAuto };
                });
                Lampa.Select.show({
                  title: Lampa.Lang.translate('iptv_move_select'),
                  items: mitems,
                  onSelect: function onSelect(sel) {
                    _this2.toggle();
                    Moves.set(element, sel.auto ? '' : sel.group);
                    Compat.noty(sel.auto ? Lampa.Lang.translate('iptv_move_reset') : (Lampa.Lang.translate('iptv_move_done') + ' ' + sel.group));
                    Filters.reload();
                  },
                  onBack: _this2.toggle.bind(_this2)
                });
              }
            },
            onBack: _this2.toggle.bind(_this2)
          });
        }).on('hover:enter', function () {
          if (window.iptv_mobile && item._firstTapTs && (Date.now() - item._firstTapTs < 450)) {
            item._firstTapTs = 0;
            var rootEl = item.closest ? item.closest('.iptv-mobile') : null;
            if (rootEl) rootEl.classList.remove('is-scrolling');
            return;
          }
          _this2.listener.send('play', {
            position: position,
            total: _this2.icons.length
          });
        });

        _this2.html.append(item);
        if (Compat.controllerOwn(_this2)) Lampa.Controller.collectionAppend(item);
        if (window.iptv_mobile) { item.removeClass('layer--visible layer--render'); Lampa.Utils.trigger(item, 'visible'); }
      });
      Compat.layerVisible(_this2.html);
      setTimeout(function () {
        Compat.layerVisible(_this2.html);
      }, 30);
    },
    toggle: function toggle() {
      var _this3 = this;
      Lampa.Controller.add('iptv_icons', {
        link: this,
        toggle: function toggle() {
          var tiles = $(_this3.html).find('.selector');
          if (tiles.length) {
            Lampa.Controller.collectionSet($(_this3.html));
            Lampa.Controller.collectionFocus(_this3.last, $(_this3.html));
          } else _this3.listener.send('toggle', 'menu');
        },
        left: function left() {
          var m = Compat.field('iptv_card_design', 'adaptive_lite');
          if ((m === 'grid3' || m === 'grid4' || m === 'tiles' || m === 'adaptive_lite' || m === 'adaptive_pro') && Navigator.canmove('left')) Navigator.move('left');
          else _this3.listener.send('toggle', 'menu');
        },
        right: function right() {
          var m = Compat.field('iptv_card_design', 'adaptive_lite');
          if ((m === 'grid3' || m === 'grid4' || m === 'tiles' || m === 'adaptive_lite' || m === 'adaptive_pro') && Navigator.canmove('right')) Navigator.move('right');
          else _this3.listener.send('toggle', 'details');
        },
        up: function up() {
          if (Navigator.canmove('up')) Navigator.move('up');else Lampa.Controller.toggle('head');
        },
        down: function down() {
          if (Navigator.canmove('down')) Navigator.move('down');
        },
        back: function back() {
          _this3.listener.send('back');
        }
      });
      Lampa.Controller.toggle('iptv_icons');
    },
    render: function render() {
      return this.scroll.render(true);
    },
    destroy: function destroy() {
      this.clearImgs();
      this.icon_items = [];
      this.scroll.destroy();
      this.html.remove();
    }
  });
  var EPG = function () {
    function EPG() {
      _classCallCheck(this, EPG);
    }

    _createClass(EPG, null, [{
      key: "init",
      value: function init() {
        var _this = this;
        var ts = new Date().getTime();
        Api.time(function (json) {
          var te = new Date().getTime();
          _this.time_offset = json.time < ts || json.time > te ? json.time - te : 0;
        });
      }
    }, {
      key: "time",
      value: function time(channel) {
        var timeshift = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0;
        var date = new Date(),
            time = date.getTime() + this.time_offset,
            ofst = parseInt((localStorage.getItem('time_offset') == null ? 'n0' : localStorage.getItem('time_offset')).replace('n', ''), 10);
        date = new Date(time + ofst * 1000 * 60 * 60);
        var offset = channel.name.match(/([+|-]\d)$/);
        if (offset) {
          date.setHours(date.getHours() + parseInt(offset[1], 10));
        }
        var result = date.getTime();
        result -= timeshift;
        return result;
      }
    }, {
      key: "position",
      value: function position(channel, list, timeshift) {
        if (!list || !list.length) return 0;
        var tim = this.time(channel, timeshift);
        var now = list.find(function (p) {
          return tim >= p.start && tim < p.stop;
        });
        return now ? list.indexOf(now) : list.length - 1;
      }
    }, {
      key: "timeline",
      value: function timeline(channel, program, timeshift) {
        var time = this.time(channel, timeshift);
        var total = program.stop - program.start;
        var less = program.stop - time;
        return Math.min(100, Math.max(0, (1 - less / total) * 100));
      }
    }, {
      key: "list",
      value: function list(channel, _list) {
        var size = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 10;
        var position = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : 0;
        var day_lst = '';
        var day_prg = '';
        var day_nam = {};
        var display = [];

        [[-1, 'iptv_yesterday'], [0, 'iptv_today'], [1, 'iptv_tomorrow']].forEach(function (d) {
          var dt = new Date(Date.now());
          dt.setDate(dt.getDate() + d[0]);
          day_nam[dt.toDateString()] = Lampa.Lang.translate(d[1]);
        });

        var watch = _list[this.position(channel, _list)];

        _list.slice(position, position + size).forEach(function (elem) {
          day_prg = new Date(elem.start).toDateString();
          if (day_lst !== day_prg) {
            day_lst = day_prg;
            display.push({
              type: 'date',
              date: day_nam[day_prg] ? day_nam[day_prg] : Lampa.Utils.parseTime(elem.start)["short"]
            });
          }
          display.push({
            type: 'program',
            program: elem,
            watch: watch == elem
          });
        });

        return display;
      }
    }]);
    return EPG;
  }();

  _defineProperty(EPG, "time_offset", 0);

  var Details = function () {
    function Details(listener) {
      var _this = this;
      _classCallCheck(this, Details);
      this.listener = listener;
      this.html = Lampa.Template.js('cub_iptv_details');
      this.title = this.html.find('.iptv-details__title');
      this.play = this.html.find('.iptv-details__play');
      this.progm = this.html.find('.iptv-details__program'); this.bar = this.html.find('.iptv-details__bar'); this.barFill = this.bar ? this.bar.find('div') : null;
      this.progm_image = false;
      this.desc = document.createElement('div');
      this.desc.addClass('iptv-details__desc');
      this.progm.parentNode.insertBefore(this.desc, this.progm);
      this.empty_html = Lampa.Template.js('cub_iptv_details_empty');
      this.listener.follow('details-load', this.draw.bind(this));
      if (window.iptv_mobile) this.html.removeClass('layer--wheight');
      this.timer = setInterval(function () {
        if (document.hidden) return;
        if (_this.timeline) _this.timeline();
      }, 1000 * 5);
      this._onVisChange = function () { if (!document.hidden && _this.timeline) _this.timeline(); };
      try { document.addEventListener('visibilitychange', this._onVisChange); } catch (e) {}
    }
    _createClass(Details, [{
      key: "draw",
      value: function draw(channel) {
        var _this2 = this;
        this.title.text(Utils.clearChannelName(channel.name));
        this.group(channel, Utils.clearMenuName(channel.group || Lampa.Lang.translate('player_unknown')));
        this.wait_for = channel.name;

        if (channel.id || Compat.field('iptv_guide_custom')) {
          this.progm.text(Lampa.Lang.translate('loading') + '...');
          Api.program({
            name: channel.name,
            channel_id: channel.id,
            time: EPG.time(channel),
            tvg: channel.tvg
          }).then(function (program) {
            if (_this2.wait_for == channel.name) {
              if (program.length) _this2.program(channel, program);else _this2.empty();
            }
          })["catch"](function (e) {
            _this2.empty();
          });
        } else {
          this.empty();
        }
      }
    }, {
      key: "group",
      value: function group(channel, title) {
        this.play.empty();
        var group = document.createElement('span');
        group.text(title);

        if (Utils.hasArchive(channel)) {
          var archive = document.createElement('span');
          archive.addClass('lb').text('A');
          this.play.append(archive);
        }

        var hd = Utils.isHD(channel.name);
        if (hd) {
          var hd_lb = document.createElement('span');
          hd_lb.addClass('lb').text(hd.toUpperCase());
          this.play.append(hd_lb);
        }

        this.play.append(group);
      }
    }, {
      key: "empty",
      value: function empty() {
        this.timeline = false;
        if (this.bar) this.bar.removeClass('visible');
        if (this.desc) this.desc.html('');
        this.progm.empty().append(this.empty_html);
      }
    }, {
      key: "buildProgramList",
      value: function buildProgramList(channel, program, params) {
        var _this3 = this;
        var stime = EPG.time(channel);
        var start = EPG.position(channel, program);
        var archive = Utils.hasArchive(channel);

        if (!params && program[start]) {
          var curP = program[start];
          var tRange = (window.iptv_mobile && curP.start && curP.stop) ? (Lampa.Utils.parseTime(curP.start).time + '–' + Lampa.Utils.parseTime(curP.stop).time + ' · ') : '';
          this.group(channel, tRange + Lampa.Utils.shortText(Utils.clear(curP.title), 50));
        }

        var target_endless = Compat.endless(function (position) {
          if (position >= program.length) return target_endless ? target_endless.to(position - 1) : null;
          var wrap = document.createElement('div');
          var list = EPG.list(channel, program, 10, position);
          wrap.addClass('iptv-details__list');
          list.forEach(function (elem, index) {
            var item = document.createElement('div');
            if (elem.type == 'date') item.addClass('iptv-program-date').text(elem.date);else {
              item.addClass('iptv-program selector');
              var head, icon_wrap, icon_img, head_body;
              var time = document.createElement('div');
              time.addClass('iptv-program__time').text(Lampa.Utils.parseTime(elem.program.start).time);
              var body = document.createElement('div');
              body.addClass('iptv-program__body');
              var title = document.createElement('div');
              title.addClass('iptv-program__title').text(Utils.clear(elem.program.title));

              if (elem.program.icon && index == 1) {
                head = document.createElement('div');
                head_body = document.createElement('div');
                icon_wrap = document.createElement('div');
                icon_img = document.createElement('img');
                head.addClass('iptv-program__head');
                head_body.addClass('iptv-program__head-body');
                icon_wrap.addClass('iptv-program__icon-wrap');
                icon_img.addClass('iptv-program__icon-img');
                icon_wrap.append(icon_img);
                head.append(icon_wrap);
                head.append(head_body);
                head_body.append(title);
                body.append(head);
                if (_this3.progm_image && _this3.progm_image.waiting) _this3.progm_image.src = '';

                icon_img.onload = function () {
                  icon_img.waiting = false;
                  icon_wrap.addClass('loaded');
                };

                icon_img.onerror = function () {
                  icon_wrap.addClass('loaded-error');
                  icon_img.src = './img/img_broken.svg';
                };

                icon_img.waiting = true;
                icon_img.src = elem.program.icon;
                _this3.progm_image = icon_img;
              } else {
                body.append(title);
              }
              if (elem.watch) {
                var timeline = document.createElement('div');
                timeline.addClass('iptv-program__timeline');
                var div = document.createElement('div');
                div.style.width = EPG.timeline(channel, elem.program) + '%';
                timeline.append(div);

                if (!params) {
                  _this3.timeline = function () {
                    var percent = EPG.timeline(channel, elem.program);
                    div.style.width = percent + '%';
                    if (_this3.barFill) { _this3.barFill.style.width = percent + '%'; if (_this3.bar) _this3.bar.addClass('visible'); }
                    if (percent >= 100) {
                      var next = EPG.position(channel, program);
                      if (start !== next) _this3.program(channel, program);
                    }
                  };
                }

                if (archive) {
                  item.on('hover:enter', function () {
                    var data = {
                      program: elem.program,
                      position: position,
                      channel: channel,
                      playlist: program.slice(Math.max(0, position - 40), start)
                    };
                    if (params) params.onPlay(data);else _this3.listener.send('play-archive', data);
                  });
                }

                item.addClass('played');
                if (elem.program.icon && head_body) {
                  head_body.append(timeline);
                } else {
                  body.append(timeline);
                }
              }

              if (index == 1 && elem.program.desc) {
                var text = Utils.clear(elem.program.desc);
                if (text.length > 300) text = text.slice(0, 300) + '...';
                var descr = document.createElement('div');
                descr.addClass('iptv-program__descr').text(text);
                body.append(descr);
              }

              if (archive) {
                var minus = stime - archive * 1000 * 60 * 60 * 24;
                if (elem.program.start > minus && elem.program.stop < stime) {
                  item.addClass('archive');
                  item.on('hover:enter', function () {
                    var data = {
                      program: elem.program,
                      position: position,
                      channel: channel,
                      timeshift: stime - elem.program.start,
                      playlist: program.slice(Math.max(0, position - 40), start)
                    };
                    if (params) params.onPlay(data);else _this3.listener.send('play-archive', data);
                  });
                }
              }

              item.append(time);
              item.append(body);
              item.on('hover:focus hover:hover', function () {
                _this3.showDesc(elem.program);
              });
            }
            wrap.append(item);
          });
          return wrap;
        }, {
          position: start
        });
        return target_endless;
      }
    }, {
      key: "showDesc",
      value: function showDesc(program) {
        if (!this.desc) return;
        if (!program) {
          this.desc.removeClass('visible');
          return;
        }
        var time = Lampa.Utils.parseTime(program.start).time + ' - ' + Lampa.Utils.parseTime(program.stop).time;
        var html = '<div class="iptv-details__desc-title">' + Utils.escape(Utils.clear(program.title || '')) + '</div>';
        html += '<div class="iptv-details__desc-time">' + time + (program.category ? ' &middot; ' + Utils.escape(Utils.clear(program.category)) : '') + '</div>';
        if (program.desc) {
          html += '<div class="iptv-details__desc-text">' + Utils.escape(Utils.clear(program.desc)) + '</div>';
        }
        this.desc.html(html);
        this.desc.addClass('visible');
      }
    }, {
      key: "playlist",
      value: function playlist(channel, program) {
        var params = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : {};
        return this.buildProgramList(channel, program, params);
      }
    }, {
      key: "program",
      value: function program(channel, _program) {
        if (this.endless) { try { this.endless.destroy(); } catch (e) {} this.endless = null; }
        this.timeline = false;
        this._last_ch = channel; this._last_prg = _program;
        if (window.iptv_mobile) {
          var _thisM = this, stime = EPG.time(channel), start = EPG.position(channel, _program), archive = Utils.hasArchive(channel);
          if (_program.length && _program.slice(start, start + 1).shift()) {
            var curP = _program.slice(start, start + 1).shift();
            var tRange = (curP.start && curP.stop) ? (Lampa.Utils.parseTime(curP.start).time + '–' + Lampa.Utils.parseTime(curP.stop).time + ' · ') : '';
            this.group(channel, tRange + Lampa.Utils.shortText(Utils.clear(curP.title), 50));
          }
          var wrap = document.createElement('div'); wrap.addClass('iptv-details__list');
          var fromIdx = Math.max(0, start - 15), toIdx = Math.min(_program.length, start + 40);
          EPG.list(channel, _program, toIdx - fromIdx, fromIdx).forEach(function (elem) {
            var item = document.createElement('div');
            if (elem.type == 'date') { item.addClass('iptv-program-date').text(elem.date); }
            else {
              item.addClass('iptv-program selector');
              var time = document.createElement('div'); time.addClass('iptv-program__time').text(Lampa.Utils.parseTime(elem.program.start).time);
              var body = document.createElement('div'); body.addClass('iptv-program__body');
              var title = document.createElement('div'); title.addClass('iptv-program__title').text(Utils.clear(elem.program.title));
              body.append(title);
              if (elem.watch) {
                item.addClass('played');
                var tl = document.createElement('div'); tl.addClass('iptv-program__timeline');
                var dv = document.createElement('div'); dv.style.width = EPG.timeline(channel, elem.program) + '%';
                tl.append(dv); body.append(tl);
                _thisM.timeline = function () {
                  var pct = EPG.timeline(channel, elem.program); dv.style.width = pct + '%';
                  if (_thisM.barFill) { _thisM.barFill.style.width = pct + '%'; if (_thisM.bar) _thisM.bar.addClass('visible'); }
                };
              }
              if (archive && elem.program.start > (stime - archive * 86400000) && elem.program.stop < stime) {
                item.addClass('archive');
                item.on('click hover:enter', function () {
                  _thisM.listener.send('play-archive', { program: elem.program, position: start, channel: channel, timeshift: stime - elem.program.start, playlist: _program.slice(Math.max(0, start - 40), start) });
                });
              }
              item.append(time); item.append(body);
            }
            wrap.append(item);
          });
          this.progm.empty().append(wrap);
          setTimeout(function () {
            var curEl = _thisM.progm.querySelector('.iptv-program.played');
            if (curEl && _thisM.progm) _thisM.progm.scrollTop = Math.max(0, curEl.offsetTop - 16);
          }, 30);
          return;
        }
        this.endless = this.buildProgramList(channel, _program);
        this.progm.empty().append(this.endless.render());
      }
    }, {
      key: "toggle",
      value: function toggle() {
        var _this4 = this;
        Lampa.Controller.add('iptv_details', {
          link: this,
          toggle: function toggle() {
            var tiles = $(_this4.html).find('.selector');
            if (tiles.length) {
              Lampa.Controller.collectionSet($(_this4.html));
              Lampa.Controller.collectionFocus(false, $(_this4.html));
            } else _this4.listener.send('toggle', 'icons');
          },
          left: function left() {
            _this4.listener.send('toggle', 'icons');
          },
          up: function up() {
            if (_this4.endless) {
              _this4.endless.move(-1);
              Lampa.Controller.collectionSet(_this4.html);
              Lampa.Controller.collectionFocus(false, _this4.html);
            }
          },
          down: function down() {
            if (_this4.endless) {
              _this4.endless.move(1);
              Lampa.Controller.collectionSet(_this4.html);
              Lampa.Controller.collectionFocus(false, _this4.html);
            }
          },
          back: function back() {
            _this4.listener.send('back');
          }
        });
        Lampa.Controller.toggle('iptv_details');
      }
    }, {
      key: "render",
      value: function render() {
        return this.html;
      }
    }, {
      key: "destroy",
      value: function destroy() {
        this.html.remove();
        clearInterval(this.timer);
        if (this._onVisChange) { try { document.removeEventListener('visibilitychange', this._onVisChange); } catch (e) {} this._onVisChange = null; }
        this.wait_for = false;
        if (this.endless) { try { this.endless.destroy(); } catch (e) {} this.endless = null; }
      }
    }]);

    return Details;
  }();
  var last_query = '';

  var Search = function () {
    function Search() {
      _classCallCheck(this, Search);
    }

    _createClass(Search, null, [{
      key: "find",
      value: function find(channels, call) {
        var controller = Lampa.Controller.enabled().name;
        Lampa.Input.edit({
          value: last_query,
          free: true,
          nosave: true
        }, function (new_value) {
          last_query = new_value;
          Lampa.Controller.toggle(controller);
          call({
            channels: channels.filter(function (c) {
              return c.name.toLowerCase().indexOf(new_value.toLowerCase()) >= 0;
            }),
            query: new_value
          });
        });
      }
    }]);

    return Search;
  }();

  var Menu = function () {
    function Menu(listener) {
      var _this0 = this;
      _classCallCheck(this, Menu);
      this.listener = listener;
      this.html = Lampa.Template.js('cub_iptv_menu');
      this.menu = this.html.find('.iptv-menu__list');
      this.scroll = new Lampa.Scroll({
        mask: !window.iptv_mobile,
        over: true,
        horizontal: window.iptv_mobile
      });
      if (!window.iptv_mobile) this.scroll.minus();
      this.scroll.append(this.html);
      this.adultView = false;
      this.adultFolder = null;
      this.suppress_pilot = false;
      this.folderFocusPending = false;
      this.built_once = false;
      this._current_channels = [];
      this._search_item = null;
      var headEl = this.html.find('.iptv-menu__head');if (headEl && !headEl.querySelector('.iptv-menu__hd-desk')) {  var hdDesk = document.createElement('div');  hdDesk.addClass('iptv-menu__hd-desk selector' + (Compat.field('iptv_only_hd', false) ? ' active' : ''));  hdDesk.text('HD');  hdDesk.on('hover:enter', function () {    var cur = !!Compat.field('iptv_only_hd', false);    Compat.set('iptv_only_hd', !cur);    Compat.noty(Lampa.Lang.translate(!cur ? 'iptv_hd_only_on' : 'iptv_hd_only_off'));    Filters.reload();  });  headEl.append(hdDesk);}this.html.find('.iptv-menu__search').on('hover:enter', function () {
        if (_this0._search_item) Search.find(_this0._current_channels, _this0._search_item.update);
      });
    }

    _createClass(Menu, [{
      key: "favorites",
      value: function favorites(channels) {
        var favorites = Favorites.list();
        if (Lampa.Storage.get('iptv_favorite_save', 'url') == 'name') {
          favorites = favorites.filter(function (f) {
            var find = channels.find(function (c) { return c.name == f.name; });
            if (find) f.url = find.url;
            return find;
          });
        }
        return favorites;
      }
    }, {
      key: "build",
      value: function build(data) {
        var _this = this;
        if (!data || !data.playlist) throw new Error('IPTV: структура плейлиста повреждена');
        if (!Array.isArray(data.playlist.menu)) data.playlist.menu = [];
        if (!Array.isArray(data.playlist.channels)) data.playlist.channels = [];

        this.menu.empty();
        var search_item = {
          name: Lampa.Lang.translate('search'),
          count: 0,
          search: true
        };
        this._current_channels = data.playlist.channels;
        this._search_item = search_item;
        this.html.find('.iptv-menu__title').text(data.name || Lampa.Lang.translate('player_playlist'));
        data.playlist.menu = data.playlist.menu.filter(function (m) {
          return !(m.search || m.favorites);
        });
        Lampa.Arrays.insert(data.playlist.menu, 0, search_item);
        var favorites = this.favorites(data.playlist.channels);
        var category = Pilot.notebook('category');
        Lampa.Arrays.insert(data.playlist.menu, 0, {
          name: Lampa.Lang.translate('settings_input_links'),
          count: favorites.length,
          favorites: true
        });
        var adult_folder = null;
        var adult_subs = [];
        data.playlist.menu = data.playlist.menu.filter(function (m) {
          if (m.favorites || m.search) return true;
          if (AutoGroups.isAdultSub(m.name)) {
            m.adult_sub = true;
            m.display = String(m.name).replace(/^Взрослые · /, '');
            adult_subs.push(m);
            return false;
          }
          if (m.name == 'Взрослые') {
            adult_folder = m;
            return false;
          }
          return true;
        });
        if (adult_folder || adult_subs.length) {
          var adult_total = 0;
          adult_subs.forEach(function (s) {
            adult_total += s.count || 0;
          });
          if (!adult_folder) adult_folder = { name: 'Взрослые', count: 0 };
          if (adult_total > (adult_folder.count || 0)) adult_folder.count = adult_total;
          adult_folder.adult_folder = true;
          if (adult_subs.length || !adult_folder.subs || !adult_folder.subs.length) adult_folder.subs = adult_subs;
          data.playlist.menu.push(adult_folder);
        }
        _this.adultFolder = adult_folder;
        if (!_this.built_once) {
          _this.built_once = true;
          if (category && AutoGroups.isAdultSub(category)) {
            _this.adultView = false;
            Pilot.notebook('category', '');
          }
        }
        var first;
        var first_item;
        var pilot;

        if (window.iptv_mobile) {
          var mobile_search_button = Lampa.Template.js('iptv_menu_mobile_button_search');
          mobile_search_button.on('hover:enter', function () {
            var actSrch = _this.menu.find('.search--menu-item.active');
            if (actSrch && first_item) { Lampa.Utils.trigger(first_item, 'hover:enter'); return; }
            Search.find(data.playlist.channels, search_item.update);
          });
          this.menu.append(mobile_search_button);var hdBtn = document.createElement('div');hdBtn.addClass('iptv-menu__list-item iptv-menu__hd-toggle selector' + (Compat.field('iptv_only_hd', false) ? ' active' : ''));hdBtn.text('HD');hdBtn.on('hover:enter', function () {  var cur = !!Compat.field('iptv_only_hd', false);  Compat.set('iptv_only_hd', !cur);  Compat.noty(Lampa.Lang.translate(!cur ? 'iptv_hd_only_on' : 'iptv_hd_only_off'));  Filters.reload();});this.menu.append(hdBtn);
        }

        if (_this.adultView && (!_this.adultFolder || !_this.adultFolder.subs || !_this.adultFolder.subs.length)) _this.adultView = false;
        var renderList = data.playlist.menu;
        if (_this.adultView && _this.adultFolder && _this.adultFolder.subs && _this.adultFolder.subs.length) {
          renderList = [{
            name: '← Назад',
            adult_back: true,
            count: 0
          }].concat(_this.adultFolder.subs);
        }
        renderList.forEach(function (menu) {
          if (menu.count == 0 && !(menu.favorites || menu.search || menu.adult_back)) return;
          var li = document.createElement('div');
          var co = document.createElement('span');
          var nm = document.createElement('div');
          var ic = document.createElement('div');
          li.addClass('iptv-menu__list-item selector');
          ic.addClass('iptv-menu__list-item-icon');
          nm.text(Utils.clearMenuName(menu.adult_sub && menu.display ? menu.display : menu.name || Lampa.Lang.translate('iptv_all_channels')));
          co.text(menu.count);
          li.append(ic);
          li.append(nm);
          li.append(co);
          var icon_name = 'group';
          if (menu.favorites) icon_name = 'fav';
          if (menu.search) icon_name = 'searched';
          if (!menu.name) icon_name = 'all';
          if (menu.adult_folder) icon_name = 'adult';
          if (menu.adult_back) icon_name = 'back';
          ic.append(Lampa.Template.js('cub_iptv_icon_' + icon_name));
          if (menu.adult_folder) _this.folderLi = li;
          if (menu.adult_back) _this.backLi = li;

          if (menu.favorites) {
            li.addClass('favorites--menu-item');
            _this._fav_counter = co;
            _this._fav_menu = menu;
            if (!_this._fav_subscribed) {
              _this._fav_subscribed = true;
              _this.listener.follow('update-favorites', function () {
                favorites = Favorites.list();
                if (_this._fav_menu) _this._fav_menu.count = favorites.length;
                if (_this._fav_counter) _this._fav_counter.text(favorites.length);
              });
            }
          } else if (menu.search) {
            li.addClass('search--menu-item');
            menu.update = function (result) {
              menu.find = result.channels;
              menu.count = result.channels.length;
              co.text(result.channels.length);
              if (menu.count) Lampa.Utils.trigger(li, 'hover:enter');else {
                Compat.noty(Lampa.Lang.translate('iptv_search_no_result') + ' (' + result.query + ')');
                if (first_item) Lampa.Utils.trigger(first_item, 'hover:enter');
              }
            };
          } else {
            if (!first_item) {
              first_item = li;
            }
            if (menu.name && !menu.adult_back) {
              var updateIcon = function updateIcon() {
                ic.empty();
                var ilock = Locked.find(Locked.format('group', menu.name)) || (AutoGroups.isAdultGroup(menu.name) && Lampa.Storage.get('parental_control', false) === true);
                ic.append(Lampa.Template.js('cub_iptv_icon_' + (ilock ? 'lock' : (menu.adult_folder ? 'adult' : 'group'))));
              };

              updateIcon();
              li.on('hover:long', function () {
                Lampa.Select.show({
                  title: Lampa.Lang.translate('title_action'),
                  items: [{
                    title: Lampa.Lang.translate(Locked.find(Locked.format('group', menu.name)) ? 'iptv_channel_unlock' : 'iptv_channel_lock'),
                    type: 'locked'
                  }, {
                    title: Lampa.Lang.translate('iptv_group_hide'),
                    type: 'hide'
                  }, {
                    title: Lampa.Lang.translate('iptv_moves_list'),
                    type: 'moves'
                  }, {
                    title: Lampa.Lang.translate('iptv_cats_title'),
                    type: 'cats'
                  }, {
                    title: Lampa.Lang.translate('iptv_hidden_title'),
                    type: 'hch'
                  }],
                  onSelect: function onSelect(a) {
                    _this.toggle();
                    if (a.type == 'locked') {
                      if (Compat.ver() >= 204) {
                        if (Locked.find(Locked.format('group', menu.name))) {
                          Compat.parental(function () {
                            _this.toggle();
                            Locked.remove(Locked.format('group', menu.name))["finally"](updateIcon);
                          }, _this.toggle.bind(_this));
                        } else {
                          Locked.add(Locked.format('group', menu.name))["finally"](updateIcon);
                        }
                      } else {
                        Compat.noty(Lampa.Lang.translate('iptv_need_update_app'));
                      }
                    } else if (a.type == 'hide') {
                      HiddenGroups.add(menu.name);
                      Compat.noty(Lampa.Lang.translate('iptv_group_hidden_noty') + ' \u00AB' + menu.name + '\u00BB');
                      if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
                    } else if (a.type == 'cats') {
                      HiddenGroups.showManager();
                    } else if (a.type == 'hch') {
                      HiddenChannels.showSelect();
                    } else if (a.type == 'moves') {
                      Moves.showSelect(window.cub_iptv_raw_channels || data.playlist.channels);
                    }
                  },
                  onBack: _this.toggle.bind(_this)
                });
              });
            } else if (!menu.favorites && !menu.search && !menu.adult_back) {
              li.on('hover:long', function () {
                var hidden = HiddenGroups.list();
                if (!hidden.length) {
                  _this.toggle();
                  return Compat.noty(Lampa.Lang.translate('iptv_group_hidden_empty'));
                }
                Lampa.Select.show({
                  title: Lampa.Lang.translate('iptv_group_hidden_title'),
                  items: hidden.map(function (name) { return { title: name, name: name }; }),
                  onSelect: function onSelect(a) {
                    _this.toggle();
                    HiddenGroups.remove(a.name);
                    Compat.noty(Lampa.Lang.translate('iptv_group_shown_noty') + ' \u00AB' + a.name + '\u00BB');
                    if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
                  },
                  onBack: _this.toggle.bind(_this)
                });
              });
            }
          }
          li.on('hover:enter', function () {
            if (menu.adult_back) {
              setTimeout(function () {
                _this.adultView = false;
                _this.folderFocusPending = true;
                _this.suppress_pilot = false;
                _this.build(data);
                _this.toggle();
              }, 10);
              return;
            }
            if (menu.count == 0) return;
            if (menu.adult_folder) {
              var openAdult = function openAdult() {
                setTimeout(function () {
                  _this.adultView = true;
                  _this.suppress_pilot = true;
                  _this.build(data);
                  _this.toggle();
                }, 10);
              };
              if (Compat.ver() >= 204 && (Locked.find(Locked.format('group', menu.name)) || AutoGroups.isAdultGroup(menu.name))) {
                return Compat.parental(openAdult, _this.toggle.bind(_this));
              }
              return openAdult();
            }
            var load = function load() {
              try {
                Pilot.notebook('category', menu.name || 'all');
                if (!data.playlist._groupMap) {
                  var gm = {};
                  for (var gi = 0; gi < data.playlist.channels.length; gi++) {
                    var gc = data.playlist.channels[gi], gg = gc.group || '';
                    if (!gm[gg]) gm[gg] = [];
                    gm[gg].push(gc);
                  }
                  data.playlist._groupMap = gm;
                }
                _this.listener.send('icons-load', {
                  menu: menu,
                  icons: menu.name ? (data.playlist._groupMap[menu.name] || []) : data.playlist.channels
                });
              } catch (e) { console.error('IPTV: menu-load', e); }
            };

            var toggle = function toggle() {
              var active = _this.menu.find('.active');
              if (active) active.removeClass('active');
              li.addClass('active');
              _this.last = li;
              if (window.iptv_mobile && li.scrollIntoView) { try { li.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {} }
              _this.listener.send('toggle', 'icons');
            };

            if (menu.favorites) {
              Pilot.notebook('category', '');
              _this.listener.send('icons-load', {
                menu: menu,
                icons: favorites
              });
            } else if (menu.search) {
              Pilot.notebook('category', '');
              _this.listener.send('icons-load', {
                menu: menu,
                icons: menu.find
              });
            } else {
              if (Compat.ver() >= 204 && (Locked.find(Locked.format('group', menu.name)) || AutoGroups.isAdultGroup(menu.name))) {
                return Compat.parental(function () {
                  load();
                  toggle();
                }, _this.toggle.bind(_this));
              } else load();
            }

            toggle();
          });
          li.on('hover:focus', function () {
            _this.scroll.update(li, true);
            _this.last = li;
          });
          if (!first && menu.count !== 0) first = li;
          if (menu.name == category && category || !menu.name && category == 'all') pilot = li;

          _this.menu.append(li);
        });
        if (_this.suppress_pilot) {
          _this.suppress_pilot = false;
          if (_this.backLi) Lampa.Utils.trigger(_this.backLi, 'hover:focus');
        } else if (_this.folderFocusPending) {
          _this.folderFocusPending = false;
          if (_this.folderLi) Lampa.Utils.trigger(_this.folderLi, 'hover:focus');else if (first) Lampa.Utils.trigger(first, 'hover:focus');
        } else if (_this.adultView && _this.backLi) {
          Lampa.Utils.trigger(_this.backLi, 'hover:focus');
        } else if (pilot) Lampa.Utils.trigger(pilot, 'hover:enter');else if (first) Lampa.Utils.trigger(first, 'hover:enter');
      }
    }, {
      key: "toggle",
      value: function toggle() {
        var _this2 = this;
        Lampa.Controller.add('iptv_menu', {
          toggle: function toggle() {
            Lampa.Controller.collectionSet(_this2.html);
            Lampa.Controller.collectionFocus(_this2.last, _this2.html);
          },
          left: function left() {
            Lampa.Controller.toggle('menu');
          },
          right: function right() {
            var li = _this2.menu && _this2.menu.find('.focus');
            if (!li) li = _this2.last;
            if (li && Lampa.Utils && Lampa.Utils.trigger) {
              Lampa.Utils.trigger(li, 'hover:enter');
            } else {
              _this2.listener.send('toggle', 'icons');
            }
          },
          up: function up() {
            if (Navigator.canmove('up')) Navigator.move('up');
            else {
              var hdBtn = _this2.html.find('.iptv-menu__hd-desk');
              if (hdBtn && document.activeElement !== hdBtn && !hdBtn.classList.contains('focus')) { Lampa.Controller.collectionFocus(hdBtn, _this2.html); }
              else Lampa.Controller.toggle('head');
            }
          },
          down: function down() {
            if (Navigator.canmove('down')) Navigator.move('down');
          },
          back: function back() {
            _this2.listener.send('back');
          }
        });
        Lampa.Controller.toggle('iptv_menu');
      }
    }, {
      key: "render",
      value: function render() {
        return this.scroll.render(true);
      }
    }, {
      key: "destroy",
      value: function destroy() {
        this.scroll.destroy();
        this.html.remove();
      }
    }]);

    return Menu;
  }();
  function strReplace(str, key2val) {
    for (var key in key2val) {
      str = str.replace(new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), key2val[key]);
    }
    return str;
  }

  function tf(t, format, u, tz) {
    format = format || '';
    tz = parseInt(tz || '0', 10) * 3600;
    var thisOffset = Math.round((EPG.time_offset || 0) / 1000);
    thisOffset += tz;
    if (!u) thisOffset += parseInt(Lampa.Storage.get('time_offset', 'n0').replace('n', ''), 10) * 60 * 60 - new Date().getTimezoneOffset() * 60;
    var d = new Date((t + thisOffset) * 1000);
    var r = {
      yyyy: d.getUTCFullYear(),
      MM: ('0' + (d.getUTCMonth() + 1)).substr(-2),
      dd: ('0' + d.getUTCDate()).substr(-2),
      HH: ('0' + d.getUTCHours()).substr(-2),
      mm: ('0' + d.getUTCMinutes()).substr(-2),
      ss: ('0' + d.getUTCSeconds()).substr(-2),
      UTF: t
    };
    return strReplace(format, r);
  }

  function unixtime$1() {
    return Math.floor((new Date().getTime() + EPG.time_offset) / 1000);
  }

  var Url = function () {
    function Url() {
      _classCallCheck(this, Url);
    }

    _createClass(Url, null, [{
      key: "prepareUrl",
      value: function prepareUrl(url, program) {
        var m = [],
            val = '',
            r = {
          start: unixtime$1,
          offset: 0
        };

        if (program) {
          var start = Math.floor(program.start / 1000);
          var end = Math.floor(program.stop / 1000);
          var duration = end - start;
          r = {
            start: start,
            utc: start,
            end: end,
            utcend: end,
            offset: unixtime$1() - start,
            duration: duration,
            durationfs: end > unixtime$1() ? 'now' : duration,
            now: unixtime$1,
            lutc: unixtime$1,
            timestamp: unixtime$1,
            d: function d(m) {
              return strReplace(m[6] || '', {
                M: Math.floor(duration / 60),
                S: duration,
                h: Math.floor(duration / 60 / 60),
                m: ('0' + Math.floor(duration / 60) % 60).substr(-2),
                s: '00'
              });
            },
            b: function b(m) {
              return tf(start, m[6], m[4], m[5]);
            },
            e: function e(m) {
              return tf(end, m[6], m[4], m[5]);
            },
            n: function n(m) {
              return tf(unixtime$1(), m[6], m[4], m[5]);
            }
          };
        }

        while (!!(m = url.match(/\${(\((([a-zA-Z\d]+?)(u)?)([+-]\d+)?\))?([^${}]+)}/))) {
          if (!!m[2] && typeof r[m[2]] === "function") val = r[m[2]](m);else if (!!m[3] && typeof r[m[3]] === "function") val = r[m[3]](m);else if (Object.prototype.hasOwnProperty.call(r, m[6])) val = typeof r[m[6]] === "function" ? r[m[6]]() : r[m[6]];else val = m[1];
          url = url.replace(m[0], encodeURIComponent(val));
        }

        return url;
      }
    }, {
      key: "catchupUrl",
      value: function catchupUrl(url, type, source) {
        type = (type || '').toLowerCase();
        source = source || '';

        if (!type) {
          if (!!source) {
            if (source.search(/^https?:\/\//i) === 0) type = 'default';else if (source.search(/^[?&/][^/]/) === 0) type = 'append';else type = 'default';
          } else if (url.indexOf('${') < 0) type = 'shift';else type = 'default';
        }

        var newUrl = '';

        switch (type) {
          case 'append':
            if (source) {
              newUrl = (source.search(/^https?:\/\//i) === 0 ? '' : url) + source;
              break;
            }
          case 'timeshift':
          case 'shift':
            newUrl = source || url;
            newUrl += (newUrl.indexOf('?') >= 0 ? '&' : '?') + 'utc=${start}&lutc=${timestamp}';
            return newUrl;
          case 'flussonic':
          case 'flussonic-hls':
          case 'flussonic-ts':
          case 'fs':
            return url.replace(/\/(video\d*|mono\d*)\.(m3u8|ts)(\?|$)/, '/$1-\${start}-\${durationfs}.$2$3').replace(/\/(index|playlist)\.(m3u8|ts)(\?|$)/, '/archive-\${start}-\${durationfs}.$2$3').replace(/\/mpegts(\?|$)/, '/timeshift_abs-\${start}.ts$1').replace(/\/live(\?|$)/, '/\${start}.ts$1');
          case 'xc':
            newUrl = url.replace(/^(https?:\/\/[^/]+)(\/live)?(\/[^/]+\/[^/]+\/)([^/.]+)\.m3u8?$/, '$1/timeshift$3\${(d)M}/\${(b)yyyy-MM-dd:HH-mm}/$4.m3u8').replace(/^(https?:\/\/[^/]+)(\/live)?(\/[^/]+\/[^/]+\/)([^/.]+)(\.ts|)$/, '$1/timeshift$3\${(d)M}/\${(b)yyyy-MM-dd:HH-mm}/$4.ts');
            break;
          case 'default':
            newUrl = source || url;
            break;
          case 'disabled':
            return false;
          default:
            return false;
        }

        if (newUrl.indexOf('${') < 0) return this.catchupUrl(newUrl, 'shift');
        return newUrl;
      }
    }]);

    return Url;
  }();
  var HUDMenu = function () {
    function HUDMenu(listener, channel) {
      _classCallCheck(this, HUDMenu);
      this.listener = listener;
      this.channel = channel;
      this.original = channel.original;
      this.html = document.createElement('div');
    }

    _createClass(HUDMenu, [{
      key: "create",
      value: function create() {
        var _this = this;
        var info = $("\n            <div class=\"iptv-hud-menu-info\">\n                <div class=\"iptv-hud-menu-info__group\">".concat(Utils.escape(this.channel.group || ''), "</div>\n                <div class=\"iptv-hud-menu-info__name\">").concat(Utils.escape(this.channel.name || ''), "</div>\n            </div>\n        "))[0];
        var favorite = this.button(Lampa.Template.get('cub_iptv_icon_favorite', {}, true), Lampa.Lang.translate('settings_input_links'), function () {
          Favorites.toggle(_this.original)["finally"](function () {
            favorite.toggleClass('active', Boolean(Favorites.find(_this.original)));
            _this.listener.send('action-favorite', _this.original);
          });
        });
        var locked = this.button(Lampa.Template.get('cub_iptv_icon_lock', {}, true), Lampa.Lang.translate(Locked.find(Locked.format('channel', this.original)) ? 'iptv_channel_unlock' : 'iptv_channel_lock'), function () {
          var name = Lampa.Controller.enabled().name;
          if (Compat.ver() >= 204) {
            if (Locked.find(Locked.format('channel', _this.original))) {
              Compat.parental(function () {
                Lampa.Controller.toggle(name);
                Locked.remove(Locked.format('channel', _this.original))["finally"](function () {
                  locked.toggleClass('active', Boolean(Locked.find(Locked.format('channel', _this.original))));
                  _this.listener.send('action-locked', _this.original);
                });
              }, function () {
                Lampa.Controller.toggle(name);
              });
            } else {
              Locked.add(Locked.format('channel', _this.original))["finally"](function () {
                locked.toggleClass('active', Boolean(Locked.find(Locked.format('channel', _this.original))));
                _this.listener.send('action-locked', _this.original);
              });
            }
          } else {
            Compat.noty(Lampa.Lang.translate('iptv_need_update_app'));
          }
        });
        favorite.toggleClass('active', Boolean(Favorites.find(this.original)));
        locked.toggleClass('active', Boolean(Locked.find(Locked.format('channel', this.original))));
        var movebtn = this.button(Lampa.Template.get('cub_iptv_icon_group', {}, true), Lampa.Lang.translate('iptv_move_select'), function () {
          var pname = Lampa.Controller.enabled().name;
          var autoOn = Compat.field('iptv_auto_groups', true) !== false;
          var targets = [Lampa.Lang.translate('iptv_move_auto')].concat(autoOn ? AutoGroups.order.slice(1) : CatCache.order.filter(function (g) { return g && !AutoGroups.isAdultGroup(g) && !AutoGroups.isAdultSub(g); }));
          var srcg = _this.original._group_original || '';
          if (srcg && targets.indexOf(srcg) < 0) targets.push(srcg);
          Lampa.Select.show({
            title: Lampa.Lang.translate('iptv_move_select'),
            items: targets.map(function (g) {
              var isAuto = g == Lampa.Lang.translate('iptv_move_auto');
              return { title: g, group: isAuto ? '' : g, auto: isAuto };
            }),
            onSelect: function onSelect(sel) {
              Lampa.Controller.toggle(pname);
              Moves.set(_this.original, sel.auto ? '' : sel.group);
              Compat.noty(sel.auto ? Lampa.Lang.translate('iptv_move_reset') : (Lampa.Lang.translate('iptv_move_done') + ' ' + sel.group));
              Filters.reload();
            },
            onBack: function onBack() {
              Lampa.Controller.toggle(pname);
            }
          });
        });
        this.html.append(info);
        this.html.append(favorite);
        this.html.append(locked);
        this.html.append(movebtn);var mList = Dedup.mergedOf(this.original);if (mList && mList.length > 1) {  var qbtn = this.button(Lampa.Template.get('cub_iptv_icon_all', {}, true), Lampa.Lang.translate('iptv_quality_select') + ' (' + Dedup.qualityLabel(this.original) + ')', function () {    var pname = Lampa.Controller.enabled().name;    var qitems = mList.map(function (ch) {      var cur = ch.url === _this.original.url;      var lbl = Dedup.qualityLabel(ch);      return { title: cur ? lbl + ' — ' + Lampa.Lang.translate('iptv_quality_current') : lbl, url: ch.url, ch: ch };    });    Lampa.Select.show({      title: Lampa.Lang.translate('iptv_quality_select'),      items: qitems,      onSelect: function (sel) {        Lampa.Controller.toggle(pname);        QualityPref.set(_this.original._dedup_base, sel.url);        Compat.noty(Lampa.Lang.translate('iptv_quality_changed'));        if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();      },      onBack: function () { Lampa.Controller.toggle(pname); }    });  });  this.html.append(qbtn);}
      }
    }, {
      key: "button",
      value: function button(icon, text, call) {
        var button = $("\n            <div class=\"iptv-hud-menu-button selector\">\n                <div class=\"iptv-hud-menu-button__icon\">".concat(icon, "</div>\n                <div class=\"iptv-hud-menu-button__text\">").concat(text, "</div>\n            </div>\n        "));
        button.on('hover:enter', call);
        return button[0];
      }
    }, {
      key: "toggle",
      value: function toggle() {
        var _this2 = this;
        Lampa.Controller.add('player_iptv_hud_menu', {
          toggle: function toggle() {
            Lampa.Controller.collectionSet(_this2.render());
            Lampa.Controller.collectionFocus(false, _this2.render());
          },
          up: function up() {
            Navigator.move('up');
          },
          down: function down() {
            Navigator.move('down');
          },
          right: function right() {
            _this2.listener.send('toggle_program');
          },
          gone: function gone() {
            var focus = _this2.html.find('.focus');
            if (focus) focus.removeClass('focus');
          },
          back: function back() {
            _this2.listener.send('close');
          }
        });
        Lampa.Controller.toggle('player_iptv_hud_menu');
      }
    }, {
      key: "render",
      value: function render() {
        return this.html;
      }
    }, {
      key: "destroy",
      value: function destroy() {}
    }]);

    return HUDMenu;
  }();

  var HUDProgram = function () {
    function HUDProgram(listener, channel, program) {
      _classCallCheck(this, HUDProgram);
      this.listener = listener;
      this.channel = channel;
      this.html = document.createElement('div');
    }

    _createClass(HUDProgram, [{
      key: "create",
      value: function create() {
        var _this = this;
        this.listener.follow('set_program_endless', function (event) {
          _this.endless = event.endless;
          _this.html.append(event.endless.render());
        });
        this.listener.send('get_program_endless');
      }
    }, {
      key: "toggle",
      value: function toggle() {
        var _this2 = this;
        Lampa.Controller.add('player_iptv_hud_program', {
          toggle: function toggle() {
            Lampa.Controller.collectionSet(_this2.render());
            Lampa.Controller.collectionFocus(false, _this2.render());
          },
          up: function up() {
            if (!_this2.endless) return;
            _this2.endless.move(-1);
            Lampa.Controller.collectionSet(_this2.render());
            Lampa.Controller.collectionFocus(false, _this2.render());
          },
          down: function down() {
            if (!_this2.endless) return;
            _this2.endless.move(1);
            Lampa.Controller.collectionSet(_this2.render());
            Lampa.Controller.collectionFocus(false, _this2.render());
          },
          left: function left() {
            _this2.listener.send('toggle_menu');
          },
          gone: function gone() {
            var focus = _this2.html.find('.focus');
            if (focus) focus.removeClass('focus');
          },
          back: function back() {
            _this2.listener.send('close');
          }
        });
        Lampa.Controller.toggle('player_iptv_hud_program');
      }
    }, {
      key: "render",
      value: function render() {
        return this.html;
      }
    }, {
      key: "destroy",
      value: function destroy() {
        if (this.endless) { try { this.endless.destroy(); } catch (e) {} this.endless = null; }
      }
    }]);

    return HUDProgram;
  }();

  var HUD = function () {
    function HUD(channel, program) {
      _classCallCheck(this, HUD);
      this.listener = Lampa.Subscribe();
      this.menu = new HUDMenu(this.listener, channel, program);
      this.program = new HUDProgram(this.listener, channel, program);
      this.hud = Lampa.Template.js('cub_iptv_hud');
      this.hud.find('.iptv-hud__menu').append(this.menu.render());
      this.hud.find('.iptv-hud__program').append(this.program.render());
      document.body.find('.player').append(this.hud);
      this.listen();
    }

    _createClass(HUD, [{
      key: "create",
      value: function create() {
        this.menu.create();
        this.program.create();
        this.menu.toggle();
      }
    }, {
      key: "listen",
      value: function listen() {
        var _this = this;
        this.listener.follow('toggle_menu', function () {
          _this.menu.toggle();
        });
        this.listener.follow('toggle_program', function () {
          _this.program.toggle();
        });
      }
    }, {
      key: "destroy",
      value: function destroy() {
        this.menu.destroy();
        this.program.destroy();
        this.hud.remove();
      }
    }]);

    return HUD;
  }();
  var Channels = function () {
    function Channels(listener) {
      var _this = this;
      _classCallCheck(this, Channels);
      this.listener = listener;
      this.html = Lampa.Template.js('cub_iptv_content');
      this.inner_listener = Lampa.Subscribe();
      this.menu = new Menu(this.inner_listener);
      this.icons = new Icons(this.inner_listener);
      this.details = new Details(this.inner_listener);
      this.inner_listener.follow('toggle', function (name) {
        _this[name].toggle();
        _this.active = _this[name];
      });
      this.inner_listener.follow('back', function () {
        var exp = _this.html && _this.html.querySelector('.iptv-content__details.is-expanded');
        if (exp) { exp.classList.remove('is-expanded'); return; }
        _this.listener.send('playlist-main');
      });
      this.inner_listener.follow('play', this.playChannel.bind(this));
      this.inner_listener.follow('play-archive', function (d) { var exp = _this.html && _this.html.querySelector('.iptv-content__details.is-expanded'); if (exp) exp.classList.remove('is-expanded'); _this.playArchive(d); });
      this.active = this.menu;
      window.cub_iptv_no_autoplay = false;
      window.cub_iptv_reload = function () {
        if (_this.playlist_data) {
          window.cub_iptv_no_autoplay = true;
          _this.load(_this.playlist_data);
        }
      };
      window.cub_iptv_rebuild = function () {
        if (_this.raw_channels) {
          window.cub_iptv_no_autoplay = true;
          _this.build(_this.last_data);
        }
      };
      this.html.find('.iptv-content__menu').append(this.menu.render());
      var chWrap = this.html.find('.iptv-content__channels');
      chWrap.append(this.icons.render());
      var topBtn = document.createElement('div');
      topBtn.addClass('iptv-scroll-top');
      topBtn.text('↑');
      topBtn.on('click', function () { if (chWrap) { try { chWrap.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { chWrap.scrollTop = 0; } } });
      this.html.append(topBtn);
      var _rafTick = false;
      var onChScrollRaf = function () {
        _rafTick = false;
        if (!window.iptv_mobile || !chWrap) return;
        if (topBtn) topBtn.classList.toggle('visible', chWrap.scrollTop > 420);
        if (_this.icons && _this.icons.icons && (_this.icons.position + 1) * 25 < _this.icons.icons.length) {
          if (chWrap.scrollTop + chWrap.clientHeight >= chWrap.scrollHeight - 250) { _this.icons.position++; _this.icons.next(); }
        }
      };
      if (chWrap) { chWrap.addEventListener('scroll', function () { if (!_rafTick) { _rafTick = true; requestAnimationFrame(onChScrollRaf); } }, true); }
      var detWrap = this.html.find('.iptv-content__details');
      detWrap.append(this.details.render());
      var _lastDetTap = 0;
      var toggleDetDrawer = function (ev) {
        if (!window.iptv_mobile || window.innerWidth > window.innerHeight) return;
        if (ev && ev.target && ev.target.closest && ev.target.closest('.iptv-program')) {
          if (ev.stopPropagation) ev.stopPropagation();
          return;
        }
        var now = Date.now();
        if (now - _lastDetTap < 320) return;
        _lastDetTap = now;
        var willOpen = !detWrap.classList.contains('is-expanded');
        detWrap.classList.toggle('is-expanded', willOpen);
        if (willOpen) {
          if (_this.details && _this.details._last_ch && _this.details._last_prg) {
            _this.details.program(_this.details._last_ch, _this.details._last_prg);
          }
          setTimeout(function () {
            var prgBox = detWrap.querySelector('.iptv-details__program');
            var cur = detWrap.querySelector('.iptv-program.played');
            if (prgBox && cur) prgBox.scrollTop = Math.max(0, cur.offsetTop - 20);
          }, 50);
        }
      };
      var hardToggleDrawer = function (ev) {
        if (!window.iptv_mobile || window.innerWidth > window.innerHeight) return;
        if (ev && ev.target && ev.target.closest && ev.target.closest('.iptv-program')) return;
        if (ev) {
          if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
          if (ev.stopPropagation) ev.stopPropagation();
        }
        toggleDetDrawer(ev);
      };
      detWrap.addEventListener('pointerdown', hardToggleDrawer, true);
      detWrap.addEventListener('touchstart', hardToggleDrawer, true);
      detWrap.addEventListener('click', hardToggleDrawer, true);
      if (chWrap) {
        chWrap.addEventListener('touchstart', function (ev) {
          if (ev && ev.target && ev.target.closest && ev.target.closest('.iptv-content__details')) return;
          if (detWrap.classList.contains('is-expanded')) detWrap.classList.remove('is-expanded');
        }, { passive: true });
      }
    }

    _createClass(Channels, [{
      key: "build",
      value: function build(data) {
        this.empty = false;
        this.last_data = data;
        if (data && data.playlist) {
          if (!this.raw_channels && Array.isArray(data.playlist.channels)) {
            this.raw_channels = data.playlist.channels.slice();
            window.cub_iptv_raw_channels = this.raw_channels;
            if (this.raw_channels.length) Guide.setChannels(this.raw_channels);
          }
          if (this.raw_channels) {
            var work = this.raw_channels.slice();
            work = AutoGroups.apply(work);
            work = Dedup.apply(work);
            work = Moves.apply(work);
            CatCache.build(work);
            work = Filters.channels(work);
            delete data.playlist._groupMap;
            data.playlist.channels = work;
            data.playlist.menu = AutoGroups.sortMenu(Filters.menu(work));
          }
        }
        this.menu.build(data);
        this.listener.send('display', this);
      }
    }, {
      key: "addToHistory",
      value: function addToHistory(channel) {
        var board = Compat.storageCache('iptv_play_history_main_board', 20, []);
        var find = board.find(function (a) {
          return a.url == channel.url;
        });
        if (find) Lampa.Arrays.remove(board, find);
        board.push(channel);
        Compat.set('iptv_play_history_main_board', board);
      }
    }, {
      key: "playArchive",
      value: function playArchive(data) {
        var convert = function convert(p) {
          var item = {
            title: Lampa.Utils.parseTime(p.start).time + ' - ' + Lampa.Utils.capitalizeFirstLetter(p.title)
          };
          item.url = Url.catchupUrl(data.channel.url, data.channel.catchup ? data.channel.catchup.type : '', data.channel.catchup ? data.channel.catchup.source : '');
          item.url = Url.prepareUrl(item.url, p);
          item.need_check_live_stream = true;
          return item;
        };

        Compat.runas(Compat.field('player_iptv'));
        Lampa.Player.play(convert(data.program));
        Lampa.Player.playlist(data.playlist.map(convert));
      }
    }]);

    return Channels;
  }();
  Object.assign(Channels.prototype, {
    playChannel: function playChannel(data) {
      var _this2 = this, cache = { none: [] }, time, update;
      if (this._play_timer) { clearInterval(this._play_timer); this._play_timer = null; }
      if (this._play_destroy) { try { Lampa.Player.listener.remove('destroy', this._play_destroy); } catch (e) {} this._play_destroy = null; }
      if (this._play_err) { try { Lampa.Player.listener.remove('error', this._play_err); } catch (e) {} this._play_err = null; }
      if (data.position < 0 || data.position >= this.icons.icons_clone.length) return;
      var start_channel = Lampa.Arrays.clone(this.icons.icons_clone[data.position]);
      start_channel.original = this.icons.icons_clone[data.position];
      this._current_playing_orig = start_channel.original;
      data.url = Url.prepareUrl(start_channel.url);
      if (this.archive && this.archive.channel == start_channel.original) {
        data.url = Url.prepareUrl(Url.catchupUrl(this.archive.channel.url, this.archive.channel.catchup.type, this.archive.channel.catchup.source), this.archive.program);
      } else {
        this.addToHistory(Lampa.Arrays.clone(start_channel));
      }
      data.locked = Boolean(Locked.find(Locked.format('channel', start_channel.original)));
      data.onGetChannel = function (position) {
        var listLen = _this2.icons.icons_clone.length;
        if (!listLen) return null;
        if (position < 0) position = listLen - 1;
        if (position >= listLen) position = 0;
        Pilot.notebook('channel', position);
        var original = _this2.icons.icons_clone[position];
        var channel = Lampa.Arrays.clone(original);
        var timeshift = _this2.archive && _this2.archive.channel == original ? _this2.archive.timeshift : 0;
        channel.name = Utils.clearChannelName(channel.name);
        channel.group = Utils.clearMenuName(channel.group);
        channel.url = Url.prepareUrl(channel.url);
        channel.icons = []; channel.original = original; _this2._current_playing_orig = original;
        if (timeshift) {
          channel.shift = timeshift;
          channel.url = Url.prepareUrl(Url.catchupUrl(original.url, channel.catchup.type, channel.catchup.source), _this2.archive.program);
        }
        if (Locked.find(Locked.format('channel', original))) channel.locked = true;
        if (Favorites.find(original)) channel.icons.push(Lampa.Template.get('cub_iptv_icon_fav', {}, true));
        if (Locked.find(Locked.format('channel', original))) channel.icons.push(Lampa.Template.get('cub_iptv_icon_lock', {}, true));
        update = false;
        if (channel.id) {
          if (!cache[channel.id]) {
            cache[channel.id] = [];
            Api.program({ name: channel.name, channel_id: channel.id, tvg: channel.tvg, time: EPG.time(channel, timeshift) }).then(function (program) { cache[channel.id] = program; })["finally"](function () {
              Lampa.Player.programReady({ channel: channel, position: EPG.position(channel, cache[channel.id], timeshift), total: cache[channel.id].length });
            });
          } else {
            Lampa.Player.programReady({ channel: channel, position: EPG.position(channel, cache[channel.id], timeshift), total: cache[channel.id].length });
          }
        } else Lampa.Player.programReady({ channel: channel, position: 0, total: 0 });
        return channel;
      };
      data.onMenu = function (channel) {
        _this2.hud = new HUD(channel);
        _this2.hud.listener.follow('close', function () { _this2.hud = _this2.hud.destroy(); Lampa.Controller.toggle('player_tv'); });
        _this2.hud.listener.follow('get_program_endless', function () {
          var endless = _this2.details.playlist(channel, cache[channel.id || 'none'] || [], { onPlay: function (param) { Lampa.Player.close(); _this2.playArchive(param); } });
          _this2.hud.listener.send('set_program_endless', { endless: endless });
        });
        _this2.hud.listener.follow('action-favorite', function (orig) { Compat.redrawIPTV(); _this2.inner_listener.send('update-favorites'); _this2.inner_listener.send('update-channel-icon', orig); });
        _this2.hud.listener.follow('action-locked', function (orig) { Compat.redrawIPTV(); _this2.inner_listener.send('update-channel-icon', orig); });
        _this2.hud.create();
      };
      data.onPlaylistProgram = function (channel) {
        var program = cache[channel.id || 'none'] || [];
        if (!program.length) return;
        var html = document.createElement('div'); html.style.lineHeight = '1.4';
        Lampa.Modal.open({ title: '', size: 'medium', html: $(html) });
        var endless = _this2.details.playlist(channel, program, { onPlay: function (param) { Lampa.Modal.close(); Lampa.Player.close(); _this2.playArchive(param); } });
        html.append(endless.render());
        Lampa.Controller.add('modal', {
          invisible: true,
          toggle: function () { Lampa.Controller.collectionSet(html); Lampa.Controller.collectionFocus(false, html); },
          up: function () { endless.move(-1); Lampa.Controller.collectionSet(html); Lampa.Controller.collectionFocus(false, html); },
          down: function () { endless.move(1); Lampa.Controller.collectionSet(html); Lampa.Controller.collectionFocus(false, html); },
          back: function () { Lampa.Modal.close(); Lampa.Controller.toggle('player_tv'); }
        });
        Lampa.Controller.toggle('modal');
      };
      data.onPlay = function (channel) {
        Pilot.notebook('channel', _this2.icons.icons_clone.indexOf(channel.original));
        if (channel.original.added) { channel.original.view++; Favorites.update(channel.original); }
      };
      data.onGetProgram = function (channel, position, container) {
        window._iptvActiveChannels = _this2;
        if (window.iptv_mobile && !window._iptvGlobalNavInstalled) {
          window._iptvGlobalNavInstalled = true;
          var lastStepTs = 0, lastTouchTs = 0;
          var triggerChannelStep = function (isUp, e) {
            var now = Date.now();
            if (now - lastStepTs < 260) return;
            lastStepTs = now;
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
            if (e.stopPropagation) e.stopPropagation();
            if (e.preventDefault) e.preventDefault();
            var playerEl = document.querySelector('.player-video, .player');
            if (playerEl && typeof Touch === 'function' && typeof TouchEvent === 'function') {
              try {
                var cx = Math.round(window.innerWidth / 2);
                var sy = Math.round(window.innerHeight / 2);
                var ey = isUp ? (sy + 140) : (sy - 140);
                var t1 = new Touch({ identifier: 1, target: playerEl, clientX: cx, clientY: sy, pageX: cx, pageY: sy });
                var t2 = new Touch({ identifier: 1, target: playerEl, clientX: cx, clientY: ey, pageX: cx, pageY: ey });
                playerEl.dispatchEvent(new TouchEvent('touchstart', { touches: [t1], targetTouches: [t1], changedTouches: [t1], bubbles: true }));
                playerEl.dispatchEvent(new TouchEvent('touchmove', { touches: [t2], targetTouches: [t2], changedTouches: [t2], bubbles: true }));
                playerEl.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: [t2], bubbles: true }));
              } catch (te) {}
            }
            var kCode = isUp ? 38 : 40;
            if (Lampa.Keypad && Lampa.Keypad.listener) Lampa.Keypad.listener.send('keydown', { code: kCode, event: e });
          };
          var onRemoteInput = function (e) {
            if (!window.iptv_mobile) return;
            if (e.type === 'touchstart') lastTouchTs = Date.now();
            else if (e.type === 'click' && Date.now() - lastTouchTs < 600) return;
            var panelItem = e.target && e.target.closest ? e.target.closest('.player-panel-iptv-item') : null;
            if (!panelItem) return;
            var navZone = e.target.closest('.player-panel-iptv-item__control, .player-panel-iptv-item__nav, .player-panel-iptv-item__num, .player-panel-iptv-item__left');
            var rect = (navZone || panelItem).getBoundingClientRect();
            var t0 = (e.touches && e.touches.length) ? e.touches.item(0) : null;
            var clientX = t0 ? t0.clientX : e.clientX;
            var clientY = t0 ? t0.clientY : e.clientY;
            if (!navZone && (clientX - rect.left) > 95) return;
            triggerChannelStep((clientY - rect.top) < (rect.height / 2), e);
          };
          document.addEventListener('touchstart', onRemoteInput, { capture: true, passive: false });
          document.addEventListener('click', onRemoteInput, true);
        }
        update = false;
        var timeshift = channel.shift || 0, program = cache[channel.id || 'none'] || [];
        var noprog = document.createElement('div'); noprog.addClass('player-panel-iptv-item__prog-load'); noprog.text(Lampa.Lang.translate('iptv_noprogram'));
        container[0].empty().append(noprog);
        if (program.length) {
          var start = EPG.position(channel, program, timeshift), list = program.slice(position, position + 2), now = program[start];
          if (list.length) container[0].empty();
          list.forEach(function (prog) {
            var item = document.createElement('div'); item.addClass('player-panel-iptv-item__prog-item');
            var span = document.createElement('span'); span.textContent = Lampa.Utils.parseTime(prog.start).time + (now == prog ? ' - ' + Lampa.Utils.parseTime(prog.stop).time : '') + '   ' + Utils.clear(prog.title);
            item.append(span);
            if (now == prog) {
              item.addClass('watch');
              var timeline = document.createElement('div'); timeline.addClass('player-panel-iptv-item__prog-timeline');
              var div = document.createElement('div'); div.style.width = EPG.timeline(channel, prog, timeshift) + '%'; timeline.append(div);
              update = function () {
                var percent = EPG.timeline(channel, prog, timeshift); div.style.width = percent + '%';
                if (percent >= 100) { var next = EPG.position(channel, program, timeshift); if (start !== next) Lampa.Player.programReady({ channel: channel, position: next, total: cache[channel.id].length }); }
              };
              item.append(timeline);
            }
            container[0].append(item);
          });
        }
      };
      Compat.playerIPTV(data);
      time = setInterval(function () { if (update) update(); }, 10000);
      _this2._play_timer = time;
      var destroy = function () {
        Lampa.Player.listener.remove('destroy', destroy); cache = null; update = null; _this2.archive = false;
        if (_this2.hud) _this2.hud = _this2.hud.destroy(); Pilot.notebook('channel', -1); clearInterval(time);
        _this2._play_timer = null; _this2._play_destroy = null;
      };
      var _triedUrls = {}; _triedUrls[start_channel.url] = true;
      var onPlayErr = function () {
        var curOrig = _this2._current_playing_orig || start_channel.original, alts = Dedup.mergedOf(curOrig) || [];
        var nextAlt = alts.find(function (c) { return c.url && !_triedUrls[c.url]; });
        if (nextAlt) { _triedUrls[nextAlt.url] = true; curOrig.url = nextAlt.url; Compat.noty(Lampa.Lang.translate('iptv_backup_switch') + Dedup.qualityLabel(nextAlt)); Lampa.Player.play({ title: Utils.clearChannelName(curOrig.name), url: Url.prepareUrl(nextAlt.url), tv: true }); }
      };
      if (Lampa.Player && Lampa.Player.listener) { Lampa.Player.listener.follow('error', onPlayErr); _this2._play_err = onPlayErr; }
      var origDestroy = destroy; destroy = function () { if (Lampa.Player && Lampa.Player.listener) Lampa.Player.listener.remove('error', onPlayErr); _this2._play_err = null; origDestroy(); };
      Lampa.Player.listener.follow('destroy', destroy); _this2._play_destroy = destroy;
    },
    toggle: function () {
      var _this3 = this;
      if (this.empty) {
        Lampa.Controller.add('iptv_channels_empty', { invisible: true, toggle: function () { Lampa.Controller.clear(); }, left: function () { Lampa.Controller.toggle('menu'); }, up: function () { Lampa.Controller.toggle('head'); }, back: function () { _this3.listener.send('playlist-main'); } });
        Lampa.Controller.toggle('iptv_channels_empty');
      } else this.active.toggle();
    },
    render: function () { return this.empty ? this.empty.render(true) : this.html; },
    load: function (playlist) {
      this.playlist_data = playlist; this.raw_channels = null; Sync.check(); var _this4 = this; this.listener.send('loading');
      Api.playlist(playlist).then(function (d) { _this4.build(d); })["catch"](function (e) {
        var msg = typeof e == 'string' ? e : (e.responseJSON && e.responseJSON.text ? Lampa.Lang.translate('iptv_error_connect') + ': ' + Utils.escape(e.responseJSON.text) : (e.message || ''));
        _this4.empty = Compat.emptyView({ descr: '<div style="width: 60%; margin:0 auto; line-height: 1.4">' + Lampa.Lang.translate('iptv_noload_playlist') + (msg ? '<br><br>' + msg : '') + '</div>' });
        _this4.listener.send('display', _this4);
      });
    },
    destroy: function () { this.menu.destroy(); this.icons.destroy(); this.details.destroy(); this.inner_listener.destroy(); this.active = false; this.raw_channels = null; this.html.remove(); }
  });
  function Component() {
    var html = document.createElement('div');
    var listener;
    var playlist;
    var channels;
    var initialized;
    var _hasTouch = ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    window.iptv_mobile = !Compat.isTV() && (window.innerWidth <= 960 || (_hasTouch && Math.min(window.innerWidth, window.innerHeight) <= 768));
    var onResize = function () {
      var _hasTouch = ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    window.iptv_mobile = !Compat.isTV() && (window.innerWidth <= 960 || (_hasTouch && Math.min(window.innerWidth, window.innerHeight) <= 768));
      if (html) html.toggleClass('iptv-mobile', window.iptv_mobile);var nb = document.querySelector('.navigation-bar');var hd = document.querySelector('.head');if (document.body) document.body.classList.toggle('iptv-has-navbar', !!nb);if (window.iptv_mobile && html) {  var topH = hd ? hd.getBoundingClientRect().height : 54;  var botH = (nb && nb.offsetHeight) ? nb.getBoundingClientRect().height : 0;  html.style.setProperty('--iptv-top-h', Math.round(topH) + 'px');  html.style.setProperty('--iptv-bot-h', Math.round(botH) + 'px');  var sbs = html.querySelectorAll('.scroll__body'); for (var si = 0; si < sbs.length; si++) { sbs[si].style.transform = ''; }}
    };
    try { window.addEventListener('resize', onResize); window.addEventListener('orientationchange', function () { setTimeout(onResize, 150); setTimeout(onResize, 450); }); } catch (e) {}

    if (Compat.ver() >= 185) {
      listener = Lampa.Subscribe();
      playlist = new Playlist(listener);
      channels = new Channels(listener);
    }

    this.create = function () {
      return this.render();
    };

    this.initialize = function () {
      var _this = this;
      this.activity.loader(true);
      if (Compat.ver() >= 185) {
        listener.follow('display', function (controller) {
          _this.active = controller;
          _this.display(controller.render());
        });
        listener.follow('loading', this.loading.bind(this));
        listener.follow('channels-load', channels.load.bind(channels));
        listener.follow('playlist-main', playlist.main.bind(playlist));
        playlist.load();
      } else {
        var old = Lampa.Template.get('cub_iptv_list');
        old.find('.iptv-list__title').text(Lampa.Lang.translate('iptv_update_app_title'));
        old.find('.iptv-list__text').text(Lampa.Lang.translate('iptv_update_app_text'));
        $(html).append(old);
        this.activity.loader(false);
      }
      if (window.iptv_mobile) html.addClass('iptv-mobile'); if (document.body) document.body.classList.toggle('iptv-has-navbar', !!document.querySelector('.navigation-bar')); setTimeout(onResize, 800);
    };

    this.playlist = function () {
      playlist.main();
    };

    var _loadGuard = null;
    this.loading = function () {
      var self = this;
      this.activity.loader(true);
      this.active = false;
      this.start();
      if (_loadGuard) clearTimeout(_loadGuard);
      _loadGuard = setTimeout(function () { if (self.activity) self.activity.loader(false); }, 22000);
    };

    this.display = function (render) {
      if (_loadGuard) { clearTimeout(_loadGuard); _loadGuard = null; }
      html.empty().append(render);
      Compat.layerUpdate(html);
      Compat.layerVisible(html);
      this.activity.loader(false);
      this.start();
    };

    this.background = function () {
      Compat.background('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAZCAYAAABD2GxlAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAHASURBVHgBlZaLrsMgDENXxAf3/9XHFdXNZLm2YZHQymPk4CS0277v9+ffrut62nEcn/M8nzb69cxj6le1+75f/RqrZ9fatm3F9wwMR7yhawilNke4Gis/7j9srQbdaVFBnkcQ1WrfgmIIBcTrvgqqsKiTzvpOQbUnAykVW4VVqZXyyDllYFSKx9QaVrO7nGJIB63g+FAq/xhcHWBYdwCsmAtvFZUKE0MlVZWCT4idOlyhTp3K35R/6Nzlq0uBnsKWlEzgSh1VGJxv6rmpXMO7EK+XWUPnDFRWqitQFeY2UyZVryuWlI8ulLgGf19FooAUwC9gCWLcwzWPb7Wa60qdlZxjx6ooUuUqVQsK+y1VoAJyBeJAVsLJeYmg/RIXdG2kPhwYPBUQQyYF0XC8lwP3MTCrYAXB88556peCbUUZV7WccwkUQfCZC4PXdA5hKhSVhythZqjZM0J39w5m8BRadKAcrsIpNZsLIYdOqcZ9hExhZ1MH+QL+ciFzXzmYhZr/M6yUUwp2dp5U4naZDwAF5JRSefdScJZ3SkU0nl8xpaAy+7ml1EqvMXSs1HRrZ9bc3eZUSXmGa/mdyjbmqyX7A9RaYQa9IRJ0AAAAAElFTkSuQmCC');
    };

    this.start = function () {
      var _this2 = this;
      if (Lampa.Activity.active() && Lampa.Activity.active().activity !== this.activity) return;
      if (!initialized) {
        initialized = true;
        this.initialize();
      }
      this.background();
      var _wakeActive = function _wakeActive(dir) {
        if (!_this2.active || !_this2.active.toggle) return;
        _this2.active.toggle();
        try {
          var act = Lampa.Controller.enabled();
          var ctrl = act && (act.controller || act);
          if (ctrl && !ctrl.__iptvFallback && typeof ctrl[dir] === 'function') ctrl[dir]();
        } catch (e) {}
      };
      if (!this.active) {
        Lampa.Controller.add('content', {
          invisible: true,
          __iptvFallback: true,
          toggle: function toggle() {
            if (_this2.active) _this2.active.toggle();else {
              Lampa.Controller.collectionSet(html);
              Lampa.Controller.collectionFocus(false, html);
            }
          },
          left: function left() {
            Lampa.Controller.toggle('menu');
          },
          up: function up() {
            Lampa.Controller.toggle('head');
          },
          down: function down() {
            _wakeActive('down');
          },
          right: function right() {
            _wakeActive('right');
          },
          back: function back() {
            Lampa.Activity.backward();
          }
        });
      }
      Lampa.Controller.toggle('content');
    };

    this.pause = function () {};
    this.stop = function () {};
    this.render = function () { return html; };
    this.destroy = function () {
      if (_loadGuard) { clearTimeout(_loadGuard); _loadGuard = null; }
      if (playlist) playlist.destroy();
      if (channels) channels.destroy();
      try { window.removeEventListener('resize', onResize); } catch (e) {}
      if (listener) listener.destroy();
      html.remove();
    };
  }
  var UnpackStream = function () {
    var t = {},
        n = Uint8Array,
        i = Uint16Array,
        e = Uint32Array,
        r = new n(0),
        a = new n([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0]),
        s = new n([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 0, 0]),
        o = new n([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
        h = function h(t, n) {
      for (var r = new i(31), a = 0; a < 31; ++a) {
        r[a] = n += 1 << t[a - 1];
      }
      for (var s = new e(r[30]), o = 1; o < 30; ++o) {
        for (var h = r[o]; h < r[o + 1]; ++h) {
          s[h] = h - r[o] << 5 | o;
        }
      }
      return [r, s];
    },
        f = h(a, 2),
        l = f[0],
        p = f[1];

    l[28] = 258, p[258] = 28;
    var v,
        u = h(s, 0)[0],
        d = new i(32768);

    for (v = 0; v < 32768; ++v) {
      var c = (43690 & v) >>> 1 | (21845 & v) << 1;
      c = (61680 & (c = (52428 & c) >>> 2 | (13107 & c) << 2)) >>> 4 | (3855 & c) << 4, d[v] = ((65280 & c) >>> 8 | (255 & c) << 8) >>> 1;
    }

    var g = function g(t, n, e) {
      for (var r = t.length, a = 0, s = new i(n); a < r; ++a) {
        t[a] && ++s[t[a] - 1];
      }
      var o, h = new i(n);
      for (a = 0; a < n; ++a) {
        h[a] = h[a - 1] + s[a - 1] << 1;
      }
      if (e) {
        o = new i(1 << n);
        var f = 15 - n;
        for (a = 0; a < r; ++a) {
          if (t[a]) for (var l = a << 4 | t[a], p = n - t[a], v = h[t[a] - 1]++ << p, u = v | (1 << p) - 1; v <= u; ++v) {
            o[d[v] >>> f] = l;
          }
        }
      } else for (o = new i(r), a = 0; a < r; ++a) {
        t[a] && (o[a] = d[h[t[a] - 1]++] >>> 15 - t[a]);
      }
      return o;
    },
        w = new n(288);

    for (v = 0; v < 144; ++v) { w[v] = 8; }
    for (v = 144; v < 256; ++v) { w[v] = 9; }
    for (v = 256; v < 280; ++v) { w[v] = 7; }
    for (v = 280; v < 288; ++v) { w[v] = 8; }

    var y = new n(32);
    for (v = 0; v < 32; ++v) { y[v] = 5; }

    var m = g(w, 9, 1),
        b = g(y, 5, 1),
        T = function T(t) {
      for (var n = t[0], i = 1; i < t.length; ++i) {
        t[i] > n && (n = t[i]);
      }
      return n;
    },
        E = function E(t, n, i) {
      var e = n / 8 | 0;
      return (t[e] | t[e + 1] << 8) >> (7 & n) & i;
    },
        k = function k(t, n) {
      var i = n / 8 | 0;
      return (t[i] | t[i + 1] << 8 | t[i + 2] << 16) >> (7 & n);
    },
        C = function C(t, r, a) {
      (null == r || r < 0) && (r = 0), (null == a || a > t.length) && (a = t.length);
      var s = new (2 === t.BYTES_PER_ELEMENT ? i : 4 === t.BYTES_PER_ELEMENT ? e : n)(a - r);
      return s.set(t.subarray(r, a)), s;
    };

    t.FlateErrorCode = {
      UnexpectedEOF: 0, InvalidBlockType: 1, InvalidLengthLiteral: 2, InvalidDistance: 3,
      StreamFinished: 4, NoStreamHandler: 5, InvalidHeader: 6, NoCallback: 7,
      InvalidUTF8: 8, ExtraFieldTooLong: 9, InvalidDate: 10, FilenameTooLong: 11,
      StreamFinishing: 12, InvalidZipData: 13, UnknownCompressionMethod: 14
    };

    var F = ["unexpected EOF", "invalid block type", "invalid length/literal", "invalid distance", "stream finished", "no stream handler", "invalid header", "no callback", "invalid UTF-8 data", "extra field too long", "date not in range 1980-2099", "filename too long", "stream finishing", "invalid zip data", "determined by unknown compression method"],
        S = function S(t, n, i) {
      var e = new Error(n || F[t]);
      if (e.code = t, !i) throw e;
      return e;
    },
        x = function () {
      function t(t) {
        this.s = {}, this.p = new n(0), this.ondata = t;
      }
      return t.prototype.e = function (t) {
        this.ondata || S(5), this.d && S(4);
        var i = this.p.length,
            e = new n(i + t.length);
        e.set(this.p), e.set(t, i), this.p = e;
      }, t.prototype.c = function (t) {
        this.d = this.s.i = t || !1;
        var i = this.s.b,
            e = function (t, i, e) {
          var r = t.length;
          if (!r || e && e.f && !e.l) return i || new n(0);
          var h = !i || e,
              f = !e || e.i;
          e || (e = {}), i || (i = new n(3 * r));
          var p = function p(t) {
            var e = i.length;
            if (t > e) {
              var r = new n(Math.max(2 * e, t));
              r.set(i), i = r;
            }
          },
              v = e.f || 0,
              d = e.p || 0,
              c = e.b || 0,
              w = e.l,
              y = e.d,
              F = e.m,
              x = e.n,
              I = 8 * r;
          do {
            if (!w) {
              v = E(t, d, 1);
              var U = E(t, d + 1, 3);
              if (d += 3, !U) {
                var D = 4 + ((d + 7) / 8 | 0),
                    L = t[D - 4] | t[D - 3] << 8,
                    z = D + L;
                if (z > r) {
                  f && S(0);
                  break;
                }
                h && p(c + L), i.set(t.subarray(D, z), c), e.b = c += L, e.p = d = 8 * z, e.f = v;
                continue;
              }
              if (1 === U) w = m, y = b, F = 9, x = 5;else if (2 === U) {
                var B = E(t, d, 31) + 257,
                    M = E(t, d + 10, 15) + 4,
                    N = B + E(t, d + 5, 31) + 1;
                d += 14;
                var _,
                    A = new n(N),
                    G = new n(19);
                for (_ = 0; _ < M; ++_) {
                  G[o[_]] = E(t, d + 3 * _, 7);
                }
                d += 3 * M;
                var H = T(G),
                    O = (1 << H) - 1,
                    P = g(G, H, 1);
                for (_ = 0; _ < N;) {
                  var R = P[E(t, d, O)];
                  d += 15 & R;
                  var Y = R >>> 4;
                  if (Y < 16) A[_++] = Y;else {
                    var Z = 0,
                        j = 0;
                    for (16 === Y ? (j = 3 + E(t, d, 3), d += 2, Z = A[_ - 1]) : 17 === Y ? (j = 3 + E(t, d, 7), d += 3) : 18 === Y && (j = 11 + E(t, d, 127), d += 7); j--;) {
                      A[_++] = Z;
                    }
                  }
                }
                var q = A.subarray(0, B),
                    J = A.subarray(B);
                F = T(q), x = T(J), w = g(q, F, 1), y = g(J, x, 1);
              } else S(1);
              if (d > I) {
                f && S(0);
                break;
              }
            }
            h && p(c + 131072);
            for (var K = (1 << F) - 1, Q = (1 << x) - 1, V = d;; V = d) {
              var W = w[k(t, d) & K],
                  X = W >>> 4;
              if ((d += 15 & W) > I) {
                f && S(0);
                break;
              }
              if (W || S(2), X < 256) i[c++] = X;else {
                if (256 === X) {
                  V = d, w = null;
                  break;
                }
                var $ = X - 254;
                if (X > 264) {
                  var tt = X - 257,
                      nt = a[tt];
                  $ = E(t, d, (1 << nt) - 1) + l[tt], d += nt;
                }
                var it = y[k(t, d) & Q],
                    et = it >>> 4;
                it || S(3), d += 15 & it;
                var rt = u[et];
                if (et > 3) {
                  var at = s[et];
                  rt += k(t, d) & (1 << at) - 1, d += at;
                }
                if (d > I) {
                  f && S(0);
                  break;
                }
                h && p(c + 131072);
                for (var st = c + $; c < st; c += 4) {
                  i[c] = i[c - rt], i[c + 1] = i[c + 1 - rt], i[c + 2] = i[c + 2 - rt], i[c + 3] = i[c + 3 - rt];
                }
                c = st;
              }
            }
            e.l = w, e.p = V, e.b = c, e.f = v, w && (v = 1, e.m = F, e.d = y, e.n = x);
          } while (!v);
          return c === i.length ? i : C(i, 0, c);
        }(this.p, this.o, this.s);
        this.ondata(C(e, i, this.s.b), this.d), this.o = C(e, this.s.b - 32768), this.s.b = this.o.length, this.p = C(this.p, this.s.p / 8 | 0), this.s.p &= 7;
      }, t.prototype.push = function (t, n) {
        this.e(t), this.c(n);
      }, t;
    }();
    t.Inflate = x;

    var I = function () {
      function t(t) {
        this.ondata = t;
      }
      return t.prototype.push = function (t, n) {
        this.ondata(t, n);
      }, t;
    }();

    t.TextBytes = I;

    var U = function () {
      function t(t) {
        this.v = 1, x.call(this, t);
      }
      return t.prototype.push = function (t, n) {
        if (x.prototype.e.call(this, t), this.v) {
          var i = this.p.length > 3 ? function (t) {
            31 === t[0] && 139 === t[1] && 8 === t[2] || S(6, "invalid gzip data");
            var n = t[3], i = 10;
            4 & n && (i += t[10] | 2 + (t[11] << 8));
            for (var e = (n >> 3 & 1) + (n >> 4 & 1); e > 0;) { e -= !t[i++]; }
            return i + (2 & n);
          }(this.p) : 4;
          if (i >= this.p.length && !n) return;
          this.p = this.p.subarray(i), this.v = 0;
        }
        n && (this.p.length < 8 && S(6, "invalid gzip data"), this.p = this.p.subarray(0, -8)), x.prototype.c.call(this, n);
      }, t;
    }();

    t.Gunzip = U, t.Decompress = function () {
      function t(t) {
        this.G = U, this.I = x, this.T = I, this.ondata = t;
      }
      return t.prototype.push = function (t, i) {
        if (this.ondata || S(5), this.s) this.s.push(t, i);else {
          if (this.p && this.p.length) {
            var e = new n(this.p.length + t.length);
            e.set(this.p), e.set(t, this.p.length);
            this.p = e;
          } else this.p = t;

          if (this.p.length > 2) {
            var r = this,
                a = function a() {
              r.ondata.apply(r, arguments);
            };
            this.s = 31 === this.p[0] && 139 === this.p[1] && 8 === this.p[2] ? new this.G(a) : new this.T(a), this.s.push(this.p, i), this.p = null;
          }
        }
      }, t;
    }();
    var D = "undefined" != typeof TextDecoder && new TextDecoder(),
        L = 0;

    try {
      D.decode(r, { stream: !0 }), L = 1;
    } catch (t) {}

    return t.DecodeUTF8 = function () {
      function t(t) {
        this.ondata = t, L ? this.t = new TextDecoder() : this.p = r;
      }
      return t.prototype.push = function (t, i) {
        if (this.ondata || S(5), i = !!i, this.t) return this.ondata(this.t.decode(t, { stream: !0 }), i), void (i && (this.t.decode().length && S(8), this.t = null));
        this.p || S(4);
        var e = new n(this.p.length + t.length);
        e.set(this.p), e.set(t, this.p.length);
        var r = function (t) {
          for (var n = "", i = 0;;) {
            var e = t[i++], r = (e > 127) + (e > 223) + (e > 239);
            if (i + r > t.length) return [n, C(t, i - 1)];
            r ? 3 === r ? (e = ((15 & e) << 18 | (63 & t[i++]) << 12 | (63 & t[i++]) << 6 | 63 & t[i++]) - 65536, n += String.fromCharCode(55296 | e >> 10, 56320 | 1023 & e)) : n += 1 & r ? String.fromCharCode((31 & e) << 6 | 63 & t[i++]) : String.fromCharCode((15 & e) << 12 | (63 & t[i++]) << 6 | 63 & t[i++]) : n += String.fromCharCode(e);
          }
        }(e),
            a = r[0],
            s = r[1];
        i ? (s.length && S(8), this.p = null) : this.p = s, this.ondata(a, i);
      }, t;
    }(), t;
  }();
  var cur_time = 0;
  var channel = {};
  var maxChunkSize = 4 * 1024;
  var string_data = '';
  var percent = -1;
  var this_res = null;
  var load_end = false;
  var chunk_parse = false;
  var dcmpStrm = function dcmpStrm() {};
  var cur_pos = 0;
  var content_length = 0;
  var listener = Lampa.Subscribe();

  function nextChunk() {
    if (chunk_parse || this_res === null) return;
    chunk_parse = true;
    var len = this_res.responseText.length;
    var maxPos = Math.min(cur_pos + maxChunkSize, len);

    if (maxPos > cur_pos) {
      var finish = load_end && maxPos === len;
      dcmpStrm.push(str2ab(this_res.responseText.substring(cur_pos, maxPos)), finish);
      cur_pos = maxPos;
      percent = content_length ? cur_pos * 100 / content_length : load_end ? cur_pos * 100 / len : -1;
      listener.send('percent', { percent: percent });

      if (finish) {
        parseFinish();
        listener.send('end', {
          time: unixtime() - cur_time,
          channel: channel
        });
        channel = {};
      }
    }

    chunk_parse = false;
    requestFrame();
  }

  function parseChannel(attr, string) {
    if (!attr['id']) return;
    string = string.replace(/\n/g, '');
    var names = [];
    var m_name = string.match(/<display-name[^>]+>(.*?)</g);
    var m_icon = string.match(/<icon src="(.*?)"/);
    if (m_name) {
      names = m_name.map(function (n) {
        return n.slice(0, -1).split('>')[1];
      });
    }
    channel[attr.id] = {
      id: attr.id,
      names: names,
      icon: m_icon ? m_icon[1] : '',
      program: []
    };
    listener.send('channel', { channel: channel[attr.id] });
  }

  function parseProgramme(attr, string) {
    if (!attr['channel'] || !attr['start'] || !attr['stop'] || !channel[attr.channel]) return;
    var start = parseDate(attr.start);
    var stop = parseDate(attr.stop);
    if (isNaN(start) || isNaN(stop)) return;
    string = string.replace(/\n/g, '');
    var m_title = string.match(/<title\s+lang="ru">(.*?)</);
    var m_category = string.match(/<category\s+lang="ru">(.*?)</);
    var m_desc = string.match(/<desc\s+lang="ru">(.*?)</);
    var m_icon = string.match(/<icon src="(.*?)"/);
    if (!m_title) m_title = string.match(/<title(?:\s[^>]*)?>(.*?)</);
    if (!m_category) m_category = string.match(/<category(?:\s[^>]*)?>(.*?)</);
    if (!m_desc) m_desc = string.match(/<desc(?:\s[^>]*)?>(.*?)</);
    var prog = {
      start: start * 1000,
      stop: stop * 1000,
      title: m_title ? m_title[1] : '',
      category: m_category ? m_category[1] : '',
      desc: m_desc ? m_desc[1] : '',
      icon: m_icon ? m_icon[1] : ''
    };
    listener.send('program', {
      program: prog,
      id: attr.channel,
      channel: channel[attr.channel]
    });
  }

  function parseDate(s) {
    var m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{2})(\d{2})$/);
    if (m) return Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + m[7] + ':' + m[8]) / 1000;
    m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
    if (m) return Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6]) / 1000;
    return NaN;
  }

  function parseParams(s) {
    var o = {}, m, mm;
    if (!!(m = s.match(/([^\s=]+)=((["'])(.*?)\3|\S+)/g))) {
      for (var i = 0; i < m.length; i++) {
        if (!!(mm = m[i].match(/([^\s=]+)=((["'])(.*?)\3|\S+)/))) {
          o[mm[1].toLowerCase()] = mm[4] || mm[2];
        }
      }
    }
    return o;
  }

  function unixtime() { return Math.floor(new Date().getTime() / 1000); }

  function str2ab(str) {
    var buf = new ArrayBuffer(str.length),
        bufView = new Uint8Array(buf),
        i = 0;
    for (; i < str.length; i++) {
      bufView[i] = str.charCodeAt(i) & 0xff;
    }
    return bufView;
  }

  function parseFinish() {
    string_data = '';
    percent = -1;
    this_res = null;
    load_end = false;
    chunk_parse = false;
    dcmpStrm = function dcmpStrm() {};
    cur_pos = 0;
    content_length = 0;
  }

  function requestFrame() {
    requestAnimationFrame(nextChunk);
  }
  function parseStart(url) {
    parseFinish();
    channel = {};
    var chOrProgRegExp;

    try {
      chOrProgRegExp = new RegExp('\\s*<(programme|channel)(\\s+([^>]+)?)?>(.*?)<\\/\\1\\s*>\\s*', 'gs');
    } catch (e) {
      chOrProgRegExp = new RegExp('\\s*<(programme|channel)(\\s+([^>]+)?)?>((.|\\n)*?)<\\/\\1\\s*>\\s*', 'g');
    }

    cur_time = unixtime();
    listener.send('start');
    var xhr = new XMLHttpRequest();
    var utfDecode = new UnpackStream.DecodeUTF8(function (data, _final) {
      string_data += data;
      var lenStart = string_data.length;
      string_data = string_data.replace(chOrProgRegExp, function (match, p1, p2, p3, p4) {
        if (p1 === 'channel') parseChannel(parseParams(p3), p4);else parseProgramme(parseParams(p3), p4);
        return '';
      });

      if (lenStart === string_data.length && lenStart > 204800) {
        var text = 'Bad xml.gz file';
        if (!load_end) xhr.abort();
        parseFinish();
        listener.send('error', { text: text });
      }
    });
    dcmpStrm = new UnpackStream.Decompress(function (chunk, _final2) {
      utfDecode.push(chunk, _final2);
    });
    xhr.open('get', url);
    xhr.responseType = 'text';
    xhr.overrideMimeType('text\/plain; charset=x-user-defined');

    xhr.onreadystatechange = function () {
      if (xhr.readyState === 2) {
        content_length = xhr.getResponseHeader('content-length') || content_length;
        requestFrame();
      }
    };

    xhr.onload = xhr.onprogress = function (e) {
      this_res = this;
      load_end = e.type === 'load';
    };

    xhr.onerror = function () {
      parseFinish();
      listener.send('error', { text: 'Error connect (CORS or bad URL)' });
    };

    xhr.onabort = function () {
      parseFinish();
      listener.send('error', { text: 'Load abort' });
    };

    xhr.ontimeout = function () {
      parseFinish();
      listener.send('error', { text: 'Load timeout' });
    };

    xhr.send();
  }

  var Parser = {
    listener: listener,
    start: parseStart
  };

  (function () {
    try {
      Object.defineProperty(Parser, 'listener', {
        get: function () { return listener; },
        set: function (l) { if (l) listener = l; },
        configurable: true
      });
    } catch (e) {}
  })();

  var Guide = function () {
    function Guide() {
      _classCallCheck(this, Guide);
    }

    _createClass(Guide, null, [{
      key: "init",
      value: function init() {
        var _this = this;
        if (Compat.field('iptv_guide_update_after_start')) this.update();
        if (this.update_timer) clearInterval(this.update_timer);
        this.update_timer = setInterval(function () {
          var lastupdate = Compat.object('iptv_guide_updated_status').time || 0;
          if (Compat.field('iptv_guide_interval', '24') > 0 && lastupdate + 1000 * 60 * 60 * Compat.field('iptv_guide_interval', '24') < Date.now()) _this.update();
        }, 1000 * 60);
      }
    }, {
      key: "update",
      value: function update(status_elem) {
        var url = Compat.field('iptv_guide_url');
        if (Compat.field('iptv_guide_custom') && url) {
          if (!window.iptv_guide_update_process) {
            Parser.listener = Lampa.Subscribe();
            window.iptv_guide_update_process = Parser.listener;
            var last_id = -1;
            var program = [];
            var accepted = {};
            var finish_notified = false;
            Parser.listener.follow('program', function (data) {
              if (!accepted[data.id]) return;
              if (last_id == data.id) program.push(data.program);else {
                if (last_id != -1 && program.length) DB.rewriteData('epg', last_id, program)["finally"](function () {});
                last_id = data.id;
                program = [data.program];
              }
            });
            Parser.listener.follow('channel', function (data) {
              if (!Guide.matchChannel(data.channel.names.concat([data.channel.id]))) return;
              accepted[data.channel.id] = true;
              var keys = [];
              var push = function push(n) {
                n = (n || '').toLowerCase();
                if (n && keys.indexOf(n) < 0) keys.push(n);
                var c = Utils.clearChannelName(n || '').toLowerCase();
                if (c && keys.indexOf(c) < 0) keys.push(c);
              };
              data.channel.names.forEach(push);
              keys.forEach(function (name) {
                DB.addData('epg_channels', name, {
                  id: data.channel.id,
                  ic: data.channel.icon
                })["catch"](function () {});
              });
            });

            if (Lampa.Processing && typeof Lampa.Processing.push === 'function') {
              Parser.listener.follow('percent', function (data) {
                try { Lampa.Processing.push('iptv', data.percent); } catch (pe) {}
              });
            }

            Parser.listener.follow('end', function (data) {
              if (last_id != -1) DB.rewriteData('epg', last_id, program)["finally"](function () {});
              program = [];
              var count = Object.keys(accepted).length;
              Compat.set('iptv_guide_updated_status', {
                type: 'finish',
                channels: count,
                time: Date.now()
              });
              if (!finish_notified) {
                finish_notified = true;
                Parser.listener.send('finish', { count: count, time: Date.now() });
              }
              window.iptv_guide_update_process.destroy();
              window.iptv_guide_update_process = false;
            });
            Parser.listener.follow('error', function (data) {
              window.iptv_guide_update_process.destroy();
              window.iptv_guide_update_process = false;
              Compat.set('iptv_guide_updated_status', {
                type: 'error',
                text: data.text,
                time: Date.now()
              });
            });

            if (DB.clearTable) {
              DB.clearTable('epg')["finally"](function () {});
              DB.clearTable('epg_channels')["finally"](function () {});
            }

            setTimeout(function () { Parser.start(url); }, 100);
          }
        } else if (status_elem) {
          Compat.noty(Lampa.Lang.translate('iptv_guide_error_link'));
        }
      }
    }]);

    return Guide;
  }();

  var guide_whitelist = null;
  Guide.setChannels = function (channels) {
    var set = {};
    channels.forEach(function (c) {
      if (c.tvg && c.tvg.id) set['id:' + String(c.tvg.id).toLowerCase()] = 1;
      var add = function add(n) {
        var k = (n || '').toLowerCase().replace(/^\uFEFF/, '').replace(/["'`]/g, '').replace(/\s+/g, ' ').trim();
        if (k) set['n:' + k] = 1;
      };
      add(c.name);
      add(Utils.clearChannelName(c.name));
    });
    guide_whitelist = set;
  };
  Guide.matchChannel = function (names) {
    if (!guide_whitelist) return true;
    for (var i = 0; i < names.length; i++) {
      var k = (names[i] || '').toLowerCase().replace(/^\uFEFF/, '').replace(/["'`]/g, '').replace(/\s+/g, ' ').trim();
      if (k && (guide_whitelist['n:' + k] || guide_whitelist['id:' + k])) return true;
    }
    return false;
  };
  function init$2() {
    Lampa.Template.add('cub_iptv_content', "\n        <div class=\"iptv-content\">\n            <div class=\"iptv-content__menu\"></div>\n            <div class=\"iptv-content__channels\"></div>\n            <div class=\"iptv-content__details\"></div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_menu', "\n        <div class=\"iptv-menu\">\n            <div class=\"iptv-menu__body\">\n                <div class=\"iptv-menu__head\">\n                    <div class=\"iptv-menu__title\"></div>\n                    <div class=\"iptv-menu__search selector\">\n                        <svg width=\"23\" height=\"22\" viewBox=\"0 0 23 22\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                            <circle cx=\"9.9964\" cy=\"9.63489\" r=\"8.43556\" stroke=\"currentColor\" stroke-width=\"2.4\"></circle>\n                            <path d=\"M20.7768 20.4334L18.2135 17.8701\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\"></path>\n                        </svg>\n                    </div>\n                </div>\n                <div class=\"iptv-menu__list\"></div>\n            </div>\n        </div>\n    ");
    Lampa.Template.add('iptv_menu_mobile_button_search', "\n        <div class=\"iptv-menu__search-mobile selector\">\n            <svg width=\"23\" height=\"22\" viewBox=\"0 0 23 22\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                <circle cx=\"9.9964\" cy=\"9.63489\" r=\"8.43556\" stroke=\"currentColor\" stroke-width=\"2.4\"></circle>\n                <path d=\"M20.7768 20.4334L18.2135 17.8701\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\"></path>\n            </svg>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_details', "\n        <div class=\"iptv-details layer--wheight\">\n            <div class=\"iptv-details__play\"></div>\n            <div class=\"iptv-details__title\"></div>\n            <div class=\"iptv-details__program\"></div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_details_empty', "\n        <div class=\"iptv-details-epmty endless endless-up\">\n            <div><span></span><span style=\"width: 60%\"></span></div>\n            <div><span></span><span style=\"width: 70%\"></span></div>\n            <div><span></span><span style=\"width: 40%\"></span></div>\n            <div><span></span><span style=\"width: 55%\"></span></div>\n            <div><span></span><span style=\"width: 30%\"></span></div>\n            <div><span></span><span style=\"width: 55%\"></span></div>\n            <div><span></span><span style=\"width: 30%\"></span></div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_playlist_item', "\n        <div class=\"iptv-playlist-item selector layer--visible layer--render\">\n            <div class=\"iptv-playlist-item__body\">\n                <div class=\"iptv-playlist-item__name\">\n                    <div class=\"iptv-playlist-item__name-ico\"><span></span></div>\n                    <div class=\"iptv-playlist-item__name-text\">est</div>\n                </div>\n                <div class=\"iptv-playlist-item__url\"></div>\n            </div>\n            <div class=\"iptv-playlist-item__footer hide\">\n                <div class=\"iptv-playlist-item__details details-left\"></div>\n                <div class=\"iptv-playlist-item__details details-right\"></div>\n            </div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_list_add_custom', "\n        <div class=\"iptv-playlist-item selector layer--visible\">\n            <div class=\"iptv-playlist-item__title\"></div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_list', "\n        <div class=\"iptv-list layer--wheight\">\n            <div class=\"iptv-list__ico\">\n                <svg height=\"36\" viewBox=\"0 0 38 36\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                    <rect x=\"2\" y=\"8\" width=\"34\" height=\"21\" rx=\"3\" stroke=\"white\" stroke-width=\"3\"/>\n                    <line x1=\"13.0925\" y1=\"2.34874\" x2=\"16.3487\" y2=\"6.90754\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n                    <line x1=\"1.5\" y1=\"-1.5\" x2=\"9.31665\" y2=\"-1.5\" transform=\"matrix(-0.757816 0.652468 0.652468 0.757816 26.197 2)\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n                    <line x1=\"9.5\" y1=\"34.5\" x2=\"29.5\" y2=\"34.5\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n                </svg>\n            </div>\n            <div class=\"iptv-list__title\"></div>\n            <div class=\"iptv-list__text\"></div>\n            <div class=\"iptv-list__items\"></div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_list_empty', "\n        <div class=\"iptv-list-empty selector\">\n            <div class=\"iptv-list-empty__text\"></div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_param_lock', "\n        <div class=\"iptv-param-lock\">\n            <svg xmlns=\"http://www.w3.org/2000/svg\" version=\"1.1\" width=\"512\" height=\"512\" viewBox=\"0 0 401.998 401.998\" xml:space=\"preserve\"><path d=\"M357.45 190.721c-5.331-5.33-11.8-7.993-19.417-7.993h-9.131v-54.821c0-35.022-12.559-65.093-37.685-90.218C266.093 12.563 236.025 0 200.998 0c-35.026 0-65.1 12.563-90.222 37.688-25.126 25.126-37.685 55.196-37.685 90.219v54.821h-9.135c-7.611 0-14.084 2.663-19.414 7.993-5.33 5.326-7.994 11.799-7.994 19.417V374.59c0 7.611 2.665 14.086 7.994 19.417 5.33 5.325 11.803 7.991 19.414 7.991H338.04c7.617 0 14.085-2.663 19.417-7.991 5.325-5.331 7.994-11.806 7.994-19.417V210.135c.004-7.612-2.669-14.084-8.001-19.414zm-83.363-7.993H127.909v-54.821c0-20.175 7.139-37.402 21.414-51.675 14.277-14.275 31.501-21.411 51.678-21.411 20.179 0 37.399 7.135 51.677 21.411 14.271 14.272 21.409 31.5 21.409 51.675v54.821z\" fill=\"currentColor\"></path></svg>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_icon_favorite', "\n        <svg width=\"65\" height=\"87\" viewBox=\"0 0 65 87\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n            <path d=\"M36.1884 47.9221L32.5 42.6448L28.8116 47.9221L5.40983 81.4046C5.33938 81.5054 5.28461 81.5509 5.25807 81.5702C5.23028 81.5904 5.2049 81.6024 5.17705 81.611C5.11471 81.6301 4.99693 81.6414 4.84985 81.5951C4.70278 81.5488 4.61273 81.472 4.57257 81.4207C4.55463 81.3977 4.54075 81.3733 4.52953 81.3408C4.51882 81.3098 4.5 81.2411 4.5 81.1182V13C4.5 8.30558 8.30558 4.5 13 4.5H52C56.6944 4.5 60.5 8.30558 60.5 13V81.1182C60.5 81.2411 60.4812 81.3098 60.4705 81.3408C60.4593 81.3733 60.4454 81.3977 60.4274 81.4207C60.3873 81.472 60.2972 81.5488 60.1502 81.5951C60.0031 81.6414 59.8853 81.6301 59.8229 81.611C59.7951 81.6024 59.7697 81.5904 59.7419 81.5702C59.7154 81.5509 59.6606 81.5054 59.5902 81.4046L36.1884 47.9221Z\" stroke=\"currentColor\" stroke-width=\"9\"/>\n            <path class=\"active-layer\" d=\"M0 13C0 5.8203 5.8203 0 13 0H52C59.1797 0 65 5.8203 65 13V81.1182C65 86.0086 58.7033 87.9909 55.9018 83.9825L32.5 50.5L9.09823 83.9825C6.29666 87.9909 0 86.0086 0 81.1182V13Z\" fill=\"currentColor\"/>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_icon_lock', "\n        <svg width=\"420\" height=\"512\" viewBox=\"0 0 420 512\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n        <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M384.532 232.729C394.233 232.729 402.472 236.121 409.262 242.91C416.053 249.698 419.457 257.941 419.452 267.636V477.092C419.452 486.786 416.053 495.033 409.271 501.822C402.48 508.608 394.242 512 384.541 512H35.4568C25.7632 512 17.5189 508.604 10.7304 501.822C3.9432 495.033 0.54895 486.786 0.54895 477.092V267.64C0.54895 257.937 3.94192 249.693 10.7304 242.91C17.5189 236.121 25.7632 232.729 35.4568 232.729H47.0915V162.907C47.0915 118.301 63.0871 80.0023 95.0886 48.0009C127.085 16.0007 165.388 0 209.999 0C254.61 0 292.906 16.0007 324.905 48.0021C356.907 80.0023 372.902 118.302 372.902 162.907V232.729H384.532ZM116.91 162.907V232.729H303.088V162.907C303.088 137.212 293.996 115.269 275.82 97.092C257.635 78.9095 235.703 69.8221 210.003 69.8221C184.304 69.8221 162.367 78.9108 144.183 97.092C126.002 115.271 116.91 137.212 116.91 162.907ZM62 293C53.7157 293 47 299.716 47 308V445C47 453.284 53.7157 460 62 460H358C366.284 460 373 453.284 373 445V308C373 299.716 366.284 293 358 293H62Z\" fill=\"currentColor\"/>\n        <rect class=\"active-layer\" x=\"33\" y=\"275\" width=\"354\" height=\"203\" rx=\"15\" fill=\"currentColor\"/>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_icon_fav', "\n        <svg version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"0 0 512 512\" xml:space=\"preserve\">\n            <path fill=\"currentColor\" d=\"M391.416,0H120.584c-17.778,0-32.242,14.464-32.242,32.242v460.413c0,7.016,3.798,13.477,9.924,16.895\n            c2.934,1.638,6.178,2.45,9.421,2.45c3.534,0,7.055-0.961,10.169-2.882l138.182-85.312l138.163,84.693\n            c5.971,3.669,13.458,3.817,19.564,0.387c6.107-3.418,9.892-9.872,9.892-16.875V32.242C423.657,14.464,409.194,0,391.416,0z\n            M384.967,457.453l-118.85-72.86c-6.229-3.817-14.07-3.798-20.28,0.032l-118.805,73.35V38.69h257.935V457.453z\"></path>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_icon_group', "\n        <svg version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"0 0 512 512\" xml:space=\"preserve\">\n            <path fill=\"currentColor\" d=\"M478.354,146.286H33.646c-12.12,0-21.943,9.823-21.943,21.943v321.829c0,12.12,9.823,21.943,21.943,21.943h444.709\n                c12.12,0,21.943-9.823,21.943-21.943V168.229C500.297,156.109,490.474,146.286,478.354,146.286z M456.411,468.114H55.589V190.171\n                h400.823V468.114z\"></path>\n            <path fill=\"currentColor\" d=\"M441.783,73.143H70.217c-12.12,0-21.943,9.823-21.943,21.943c0,12.12,9.823,21.943,21.943,21.943h371.566\n                c12.12,0,21.943-9.823,21.943-21.943C463.726,82.966,453.903,73.143,441.783,73.143z\"></path>\n            <path fill=\"currentColor\" d=\"M405.211,0H106.789c-12.12,0-21.943,9.823-21.943,21.943c0,12.12,9.823,21.943,21.943,21.943h298.423\n                c12.12,0,21.943-9.823,21.943-21.943C427.154,9.823,417.331,0,405.211,0z\"></path>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_icon_searched', "\n        <svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n            <circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\" stroke=\"currentColor\" stroke-width=\"2\"></circle>\n            <path d=\"M15.5 15.5L21 21\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"></path>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_icon_all', "\n        <svg version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"0 0 512 512\" xml:space=\"preserve\">\n            <path fill=\"currentColor\" d=\"M469.333,85.333H42.667C19.14,85.333,0,104.474,0,128v256c0,23.526,19.14,42.667,42.667,42.667h426.667\n                c23.526,0,42.667-19.141,42.667-42.667V128C512,104.474,492.86,85.333,469.333,85.333z M469.333,384H42.667V128h426.667V384z\"></path>\n            <rect x=\"106.667\" y=\"170.667\" width=\"170.667\" height=\"110\" fill=\"currentColor\"></rect>\n            <rect x=\"106.667\" y=\"320\" width=\"298.667\" height=\"21.333\" fill=\"currentColor\"></rect>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_icon_adult', "\n        <svg version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\" xml:space=\"preserve\">\n            <circle cx=\"256\" cy=\"184\" r=\"76\" fill=\"currentColor\"/>\n            <path fill=\"currentColor\" d=\"M112 448c0-79.5 64.5-144 144-144s144 64.5 144 144H112z\"/>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_icon_back', "\n        <svg version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\" xml:space=\"preserve\">\n            <path fill=\"none\" stroke=\"currentColor\" stroke-width=\"48\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M336 96L176 256l160 160\"/>\n        </svg>\n    ");
    Lampa.Template.add('cub_iptv_hud', "\n        <div class=\"iptv-hud\">\n            <div class=\"iptv-hud__content\">\n                <div class=\"iptv-hud__menu\"></div>\n                <div class=\"iptv-hud__program\"></div>\n            </div>\n        </div>\n    ");
    Lampa.Template.add('cub_iptv_channel_main_board', "\n        <div class=\"iptv-channel iptv-channel--main selector layer--visible layer--render\">\n            <div class=\"iptv-channel__body\">\n                <img class=\"iptv-channel__ico\">\n            </div>\n        </div>\n    ");
    Lampa.Template.add('settings_iptv_guide', "<div>\n        <div class=\"settings-param selector\" data-type=\"toggle\" data-name=\"iptv_guide_custom\" data-children=\"use_custom_guide\">\n            <div class=\"settings-param__name\">#{iptv_param_guide_custom_title}</div>\n            <div class=\"settings-param__value\"></div>\n            <div class=\"settings-param__descr\">#{iptv_param_guide_custom_descr}</div>\n        </div>\n        <div data-parent=\"use_custom_guide\">\n            <div class=\"settings-param selector\" data-type=\"input\" data-name=\"iptv_guide_url\" placeholder=\"#{torrent_parser_set_link}\">\n                <div class=\"settings-param__name\">#{settings_parser_jackett_link}</div>\n                <div class=\"settings-param__value\"></div>\n                <div class=\"settings-param__descr\">#{iptv_param_guide_url_descr}</div>\n            </div>\n            <div class=\"settings-param selector\" data-type=\"select\" data-name=\"iptv_guide_save\">\n                <div class=\"settings-param__name\">#{iptv_param_guide_save_title}</div>\n                <div class=\"settings-param__value\"></div>\n                <div class=\"settings-param__descr\">#{iptv_param_guide_save_descr}</div>\n            </div>\n            <div class=\"settings-param selector\" data-type=\"select\" data-name=\"iptv_guide_interval\">\n                <div class=\"settings-param__name\">#{iptv_param_guide_interval_title}</div>\n                <div class=\"settings-param__value\"></div>\n                <div class=\"settings-param__descr\">#{iptv_param_guide_interval_descr}</div>\n            </div>\n            <div class=\"settings-param selector\" data-type=\"toggle\" data-name=\"iptv_guide_update_after_start\">\n                <div class=\"settings-param__name\">#{iptv_param_guide_update_after_start}</div>\n                <div class=\"settings-param__value\"></div>\n            </div>\n            <div class=\"settings-param selector settings-param--button update-guide-now\" data-static=\"true\">\n                <div class=\"settings-param__name\">#{iptv_param_guide_update_now}</div>\n            </div>\n            <div class=\"settings-param update-guide-status\" data-static=\"true\">\n                <div class=\"settings-param__name\">#{iptv_guide_status_finish}</div>\n                <div class=\"settings-param__value\">#{iptv_guide_status_noupdates}</div>\n            </div>\n        </div>\n    </div>");

    if (Compat.iptvEnabled()) {
      Lampa.Template.add('about', "<div class=\"about\">\n            <div>#{iptv_about_text}</div>\n            <div class=\"overhide\">\n                <div class=\"about__contacts\">\n                    <div><small>#{about_channel}</small><br>@lampa_channel</div>\n                    <div><small>#{about_group}</small><br>@lampa_group</div>\n                    <div><small>#{about_version}</small><br><span class=\"version_app\"></span></div>\n                    <div class=\"hide platform_android\"><small>#{about_version} Android APK</small><br><span class=\"version_android\"></span></div>\n                </div>\n            </div>\n        </div>");
    }
    var css = [
      '.iptv-list{padding:1.5em;display:flex;align-items:center;justify-content:center;flex-direction:column;padding-bottom:1em}',
      '.iptv-list__ico{width:4.5em;margin-bottom:2em;height:4.5em}.iptv-list__ico>svg{width:4.5em;height:4.5em}',
      '.iptv-list__title{font-size:1.9em;margin-bottom:1em}.iptv-list__text{font-size:1.2em;line-height:1.4;text-align:center;width:60%;margin:0 auto 2em}',
      '@media screen and (max-width:767px){.iptv-list__text{width:100%}.iptv-list__items{width:100%}}',
      '.iptv-list__items{width:80%;margin:0 auto}.iptv-list__items .scroll{height:22em}',
      '.iptv-list__item{display:flex;padding:1em;background-color:rgba(255,255,255,0.1);font-size:1.3em;line-height:1.3;border-radius:.3em;margin:1em}',
      '.iptv-list__item.focus{background-color:#fff;color:black}',
      '.iptv-playlist-item{padding:1em;background-color:rgba(255,255,255,0.1);line-height:1.3;margin:1em;border-radius:1em;position:relative}',
      '.iptv-playlist-item__body{display:flex;align-items:center}.iptv-playlist-item__url{width:60%;padding-left:1em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right}',
      '.iptv-playlist-item__title{text-align:center;padding:1em;font-size:1.3em}.iptv-playlist-item__name{display:flex;align-items:center;width:40%}',
      '.iptv-playlist-item__name-ico{background-color:#fff;border-radius:.5em;align-items:center;padding:.3em .5em;color:#000;min-width:2.3em;text-align:center}',
      '.iptv-playlist-item__name-ico>span{font-size:1.2em;font-weight:900}.iptv-playlist-item__name-text{font-weight:600;padding-left:1em}',
      '.iptv-playlist-item__footer{display:flex;margin-top:1em;justify-content:space-between}.iptv-playlist-item__details{display:flex}.iptv-playlist-item__details+div{margin-left:2em}',
      '@media screen and (max-width:480px){.iptv-playlist-item__footer{display:block}.iptv-playlist-item__details+div{margin-left:0;margin-top:1em}}',
      '.iptv-playlist-item__label{color:rgba(255,255,255,0.5)}.iptv-playlist-item__label>span{color:#fff}.iptv-playlist-item__label+.iptv-playlist-item__label:before{content:"|";display:inline-block;margin:0 1em;font-size:.7em;margin-top:-0.4em}',
      '.iptv-playlist-item.focus::after,.iptv-playlist-item.hover::after{content:"";position:absolute;top:-0.5em;left:-0.5em;right:-0.5em;bottom:-0.5em;border:.3em solid #fff;border-radius:1.4em;z-index:-1;pointer-events:none}',
      '.iptv-content{display:flex;padding:0 1.5em;line-height:1.3}.iptv-content>div{flex-shrink:0}.iptv-content__menu{width:30%;padding-right:4em}.iptv-content__channels{width:25%}.iptv-content__details{width:45%;padding-left:4em}',
      '@media screen and (max-width:900px){.iptv-content__menu{width:28%}.iptv-content__channels{width:27%}}',
      '.iptv-menu__head{display:flex;margin-bottom:2.4em;align-items:flex-start}.iptv-menu__search{flex-shrink:0;padding:.5em;margin-top:.6em;margin-right:.6em}.iptv-menu__search>svg,.iptv-menu__search-mobile>svg{width:1.5em !important;height:1.5em !important}',
      '.iptv-menu__search.focus{border-radius:100%;background-color:#fff;color:#000}.iptv-menu__search-mobile{padding:.5em}.iptv-menu__title{font-size:2.4em;font-weight:300;padding-right:1em;margin-right:auto}',
      '.iptv-menu__list-item{font-size:1.25em;font-weight:300;position:relative;padding:.55em .8em;display:flex;align-items:center;opacity:.6}.iptv-menu__list-item>div:not(.iptv-menu__list-item-icon){white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}',
      '.iptv-menu__list-item-icon{margin-right:.5em;flex-shrink:0}.iptv-menu__list-item-icon>svg{width:1em !important;height:1em !important}.iptv-menu__list-item>span{flex-shrink:0;padding-left:1em;margin-left:auto}',
      '.iptv-menu__list-item.active{color:#fff;background-color:rgba(255,255,255,0.1);border-radius:.8em;opacity:1}.iptv-menu__list-item.focus{color:#000;background-color:white;border-radius:.8em;opacity:1}.iptv-menu__list>div+div{margin-top:.3em}',
      '.iptv-channels{padding:0.6em 1.2em 1.5em 3.6em}',
      '.iptv-channel{background:linear-gradient(135deg,rgba(255,255,255,0.09),rgba(255,255,255,0.04));border:1px solid rgba(255,255,255,0.08);border-radius:0.85em;padding:0;height:4.6em;position:relative;overflow:hidden;transition:transform 0.18s ease,background 0.18s ease}',
      '.iptv-channel__body{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:flex-start;flex-direction:row;padding:0 2.8em 0 0.75em;text-align:left}',
      '.iptv-channel__logo-box{width:3.2em;height:3.2em;border-radius:0.65em;background:rgba(0,0,0,0.32);border:1px solid rgba(255,255,255,0.08);display:flex;flex-direction:column;align-items:center;justify-content:center;margin-right:0.9em;flex-shrink:0;overflow:hidden;padding:0.35em}',
      '.iptv-channel__logo-box.is-fallback{padding:0.15em;border-color:rgba(255,255,255,0.2);box-shadow:inset 0 1px 1px rgba(255,255,255,0.28)}',
      '.iptv-channel__body>.iptv-channel__ico{display:none !important}.iptv-channel__ico{width:100%;height:100%;object-fit:contain;opacity:0}.iptv-channel.loaded .iptv-channel__ico{display:block !important;opacity:1}',
      '.iptv-channel__brand{font-size:0.52em;font-weight:700;letter-spacing:0.05em;opacity:0.85;text-transform:uppercase;line-height:1;margin-bottom:0.15em;max-width:92%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}',
      '.iptv-channel__simb{font-size:1.12em;font-weight:800;line-height:1;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,0.45)}',
      '.iptv-channel__info{flex-grow:1;overflow:hidden;display:flex;flex-direction:column;justify-content:center}',
      '.iptv-channel__title-row{display:flex;align-items:center;gap:0.45em}',
      '.iptv-channel__name{font-size:1.15em;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2}',
      '.iptv-channel__badge{font-size:0.65em;font-weight:700;padding:0.15em 0.42em;border-radius:0.3em;background:rgba(255,255,255,0.16);color:#fff;flex-shrink:0}',
      '.iptv-channel__badge.is-rec{background:rgba(255,82,82,0.25);color:#ff8a8a}',
      '.iptv-channel__prog{font-size:0.88em;opacity:0.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:0.25em}.iptv-channel__prog.has-prog{opacity:0.68}',
      '.iptv-channel__progress{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,0.08);opacity:0}.iptv-channel__progress.visible{opacity:1}',
      '.iptv-channel__progress>div{height:100%;background:linear-gradient(90deg,#4facfe,#00f2fe)}',
      '.iptv-channel__chn{position:absolute;top:50%;right:100%;margin-right:0.65em;font-size:1.1em;font-weight:600;transform:translateY(-50%);opacity:0.4}',
      '.iptv-channel__icons{position:absolute;top:0.65em;right:0.75em;display:flex;opacity:0.8}.iptv-channel__icons>svg{width:1em !important;height:1em !important;margin-left:0.4em}',
      '.iptv-channel.active{border-color:rgba(255,255,255,0.35);background:rgba(255,255,255,0.14)}',
      '.iptv-channel.focus{background:#fff;color:#111;transform:scale(1.025);box-shadow:0 8px 24px rgba(0,0,0,0.45);border-color:#fff;z-index:2}',
      '.iptv-channel.focus .iptv-channel__logo-box:not(.is-fallback){background:rgba(0,0,0,0.07);border-color:rgba(0,0,0,0.1)}',
      '.iptv-channel.focus .iptv-channel__badge{background:#111;color:#fff}.iptv-channel.focus .iptv-channel__badge.is-rec{background:#e53935;color:#fff}',
      '.iptv-channel.focus .iptv-channel__prog{opacity:0.75}.iptv-channel.focus .iptv-channel__progress>div{background:#007aff}',
      '.iptv-channel.focus::before,.iptv-channel.active::before{display:none}.iptv-channel+.iptv-channel{margin-top:0.55em}',
      'body.iptv-design-prisma .iptv-channel{height:3.4em;border-radius:0.6em}body.iptv-design-prisma .iptv-channel__logo-box{width:2.3em;height:2.3em;margin-right:0.75em}',
      'body.iptv-design-prisma .iptv-channel__prog,body.iptv-design-prisma .iptv-channel__progress{display:none}body.iptv-design-prisma .iptv-channel+.iptv-channel{margin-top:0.35em}',
      'body.iptv-design-tiles .iptv-channels{display:flex;flex-wrap:wrap;gap:0.65em;padding-left:1.5em}',
      'body.iptv-design-tiles .iptv-channel{width:calc(50% - 0.35em);height:6.6em;border-radius:0.95em;margin-top:0 !important}',
      'body.iptv-design-tiles .iptv-channel__body{flex-direction:column;justify-content:center;padding:0.6em;text-align:center}',
      'body.iptv-design-tiles .iptv-channel__chn{display:none}',
      'body.iptv-design-minimal .iptv-channels{padding-left:2.8em}',
      'body.iptv-design-minimal .iptv-channel{height:2.7em;background:transparent;border:none;border-bottom:1px solid rgba(255,255,255,0.06);border-radius:0.4em}',
      'body.iptv-design-minimal .iptv-channel__logo-box{width:1.8em;height:1.8em;border-radius:0.35em;margin-right:0.65em}',
      'body.iptv-design-minimal .iptv-channel__brand,body.iptv-design-minimal .iptv-channel__prog,body.iptv-design-minimal .iptv-channel__progress{display:none}',
      'body.iptv-design-minimal .iptv-channel__simb{font-size:0.85em}body.iptv-design-minimal .iptv-channel__name{font-size:1.05em}',
      'body.iptv-design-minimal .iptv-channel+.iptv-channel{margin-top:0.15em}',
      'body.iptv-design-large .iptv-channel{height:5.8em;border-radius:1em}',
      'body.iptv-design-large .iptv-channel__logo-box{width:4.1em;height:4.1em;border-radius:0.8em;margin-right:1em}',
      'body.iptv-design-large .iptv-channel__name{font-size:1.25em}body.iptv-design-large .iptv-channel__prog{font-size:0.95em;margin-top:0.35em}',
      'body.iptv-design-grid3 .iptv-content__menu,body.iptv-design-grid4 .iptv-content__menu{width:24%;padding-right:2em}',
      'body.iptv-design-grid3 .iptv-content__channels,body.iptv-design-grid4 .iptv-content__channels{width:44%}',
      'body.iptv-design-grid3 .iptv-content__details,body.iptv-design-grid4 .iptv-content__details{width:32%;padding-left:2em}',
      'body.iptv-design-grid3 .iptv-channels,body.iptv-design-grid4 .iptv-channels{display:flex;flex-wrap:wrap;gap:0.55em;padding:0.6em 0.8em}',
      'body.iptv-design-grid3 .iptv-channel{width:calc(33.33% - 0.4em);height:6.2em;border-radius:0.85em;margin-top:0 !important}',
      'body.iptv-design-grid4 .iptv-channel{width:calc(25% - 0.45em);height:5.6em;border-radius:0.8em;margin-top:0 !important}',
      'body.iptv-design-grid3 .iptv-channel__body,body.iptv-design-grid4 .iptv-channel__body{flex-direction:column;justify-content:center;padding:0.45em;text-align:center}',
      'body.iptv-design-grid3 .iptv-channel__logo-box{width:3em;height:3em;margin:0 0 0.35em 0}',
      'body.iptv-design-grid4 .iptv-channel__logo-box{width:2.6em;height:2.6em;margin:0 0 0.3em 0}',
      'body.iptv-design-grid3 .iptv-channel__title-row,body.iptv-design-grid4 .iptv-channel__title-row{justify-content:center;max-width:100%}',
      'body.iptv-design-grid3 .iptv-channel__name{font-size:0.95em}body.iptv-design-grid4 .iptv-channel__name{font-size:0.85em}',
      'body.iptv-design-grid3 .iptv-channel__chn,body.iptv-design-grid4 .iptv-channel__chn,body.iptv-design-grid3 .iptv-channel__prog,body.iptv-design-grid4 .iptv-channel__prog,body.iptv-design-grid3 .iptv-channel__progress,body.iptv-design-grid4 .iptv-channel__progress,body.iptv-design-grid3 .iptv-channel__badge,body.iptv-design-grid4 .iptv-channel__badge{display:none}',
      '.iptv-channel--main{width:12.75em;padding-bottom:0;height:9em;flex-shrink:0}.iptv-channel--main+.iptv-channel{margin-top:0;margin-left:1em}',
      '.iptv-details{padding-top:3.5em;-webkit-mask-image:linear-gradient(to bottom,white 0,white 92%,rgba(255,255,255,0) 100%);mask-image:linear-gradient(to bottom,white 0,white 92%,rgba(255,255,255,0) 100%)}',
      '.iptv-details__play{font-size:1.3em;margin-bottom:.5em}.iptv-details__play .lb{background:rgba(255,255,255,0.3);border-radius:.2em;padding:0 .4em;margin-right:.7em}.iptv-details__play span:last-child{opacity:.5}',
      '.iptv-details__title{font-size:3.3em;font-weight:700}.iptv-details__program{padding-top:3em}.iptv-details__list>div+div{margin-top:1.6em}',
      '.iptv-details-epmty>div{display:flex}.iptv-details-epmty>div span{background-color:rgba(255,255,255,0.18);border-radius:.2em;height:1em}.iptv-details-epmty>div span:first-child{width:8%;margin-right:3.2em}.iptv-details-epmty>div+div{margin-top:2em}',
      '.iptv-program{display:flex;font-size:1.2em;font-weight:300;position:relative}.iptv-program-date{font-size:1.2em;padding-left:4.9em;margin-bottom:1em;opacity:.5}',
      '.iptv-program__head{display:flex;align-items:center}.iptv-program__head-body{flex-grow:1;padding-left:1em}.iptv-program__title{overflow:hidden;text-overflow:".";display:-webkit-box;-webkit-line-clamp:2;line-clamp:2;-webkit-box-orient:vertical}',
      '.iptv-program__icon-wrap{width:35%;flex-shrink:0;border-radius:1em;background-color:#464646;position:relative;padding-bottom:25%}.iptv-program__icon-wrap.loaded .iptv-program__icon-img{opacity:1}',
      '.iptv-program__icon-img{width:100%;height:100%;position:absolute;top:0;left:0;opacity:0;transition:opacity .1s;border-radius:1em}.iptv-program__time{flex-shrink:0;width:5em;position:relative}.iptv-program__descr{opacity:.5;margin-top:.7em}',
      '.iptv-program__timeline{border-radius:1em;background:rgba(255,255,255,0.1);margin-top:.9em}.iptv-program__timeline>div{height:.1em;border-radius:1em;background:#fff;min-height:2px}.iptv-program__body{flex-grow:1}',
      '.iptv-program.archive::after{content:"";position:absolute;top:.2em;left:3.1em;width:1em;height:1em;background:url("./img/icons/menu/time.svg") no-repeat 50% 50%;background-size:contain}',
      '.iptv-program.played::after{content:"";position:absolute;top:.2em;left:3.1em;width:1em;height:1em;background:url("./img/icons/player/play.svg") no-repeat 50% 50%;background-size:contain}',
      '.iptv-program.focus .iptv-program__time::after{content:"";position:absolute;top:0;width:2.4em;left:0;background-color:rgba(255,255,255,0.2);height:1.4em;border-radius:.2em}',
      '.iptv-hud{position:absolute;top:0;left:0;width:100%;height:100%;display:flex;line-height:1.3}.iptv-hud__content{width:100%;display:flex;padding:7em 1.5em 14em}',
      '.iptv-hud__menu,.iptv-hud__program{background-color:rgba(0,0,0,0.6);border-radius:.5em;padding:1em;overflow:hidden;display:flex}.iptv-hud__menu>div,.iptv-hud__program>div{width:100%;overflow:hidden}',
      '.iptv-hud__menu{width:22%;margin-right:1.5em}.iptv-hud__program{width:40%}.iptv-hud-menu-info{margin-bottom:1em}.iptv-hud-menu-info__group{opacity:.5}.iptv-hud-menu-info__name{line-height:1.6;font-size:1.8em}',
      '.iptv-hud-menu-button{padding:1em;border-radius:.3em;display:flex;align-items:center;background-color:rgba(255,255,255,0.06)}.iptv-hud-menu-button__icon{margin-right:1em}.iptv-hud-menu-button__icon>svg{width:1.6em !important;height:1.6em !important}',
      '.iptv-hud-menu-button__icon .active-layer{opacity:0}.iptv-hud-menu-button__text{font-size:1.3em}.iptv-hud-menu-button.focus{background-color:#fff;color:#000}.iptv-hud-menu-button.active .active-layer{opacity:1}.iptv-hud-menu-button+.iptv-hud-menu-button{margin-top:.5em}',
      '.iptv-list-empty{border:.2em dashed rgba(255,255,255,0.5);display:flex;align-items:center;justify-content:center;height:12em;border-radius:1em}',
      '.iptv-link{display:inline-block;padding:.1em .5em;border-radius:.2em;background-color:rgba(255,255,255,0.1)}.iptv-param-lock{position:absolute;top:50%;right:1.5em;margin-top:-1em;opacity:.5}.iptv-param-lock>svg{width:2em;height:2em}',
      'body.platform--orsay .iptv-menu__list-item{padding-right:2.7em}body.platform--orsay .iptv-menu__list-item>span{position:absolute;top:.5em;right:1em}',
      'body.light--version .iptv-content{font-size:.9em}body.light--version .iptv-channel{border-radius:.3em}body.light--version .iptv-channel::before{border-radius:.6em}',
      '.iptv-mobile .iptv-content{display:block;padding:0}.iptv-mobile .iptv-content__menu,.iptv-mobile .iptv-content__channels,.iptv-mobile .iptv-content__details{width:100%;padding:0}',
      '.iptv-mobile .iptv-menu__list{display:flex;align-items:center}.iptv-mobile .iptv-menu__list>div+div{margin:0 0 0 .5em}.iptv-mobile .iptv-menu__list-item{flex-shrink:0}.iptv-mobile .iptv-menu__head{display:none}',
      '.iptv-mobile .iptv-channels{display:flex;padding:0}.iptv-mobile .iptv-channel{padding-bottom:0;flex-shrink:0;width:14em;height:10em}',
      '@media screen and (max-width:400px){.iptv-mobile .iptv-channel{width:11em;height:8em}.iptv-mobile .iptv-channel .iptv-channel__simb{font-size:3.2em}}',
      '.iptv-mobile .iptv-channel__chn{display:none}.iptv-mobile .iptv-channel+.iptv-channel{margin:0 0 0 1em}.iptv-mobile .iptv-content__details{padding:0 1.5em}.iptv-mobile .iptv-details{padding-top:0;height:48vh}',
      '@media screen and (max-width:500px){.iptv-mobile .iptv-details__title{font-size:2.5em}}',
      'body.platform--browser .iptv-hud__menu,body.platform--browser .iptv-hud__program,body.platform--nw .iptv-hud__menu,body.platform--nw .iptv-hud__program{background-color:rgba(0,0,0,0.3);-webkit-backdrop-filter:blur(1em);backdrop-filter:blur(1em)}',
      'body.glass--style-opacity--medium .iptv-hud__menu,body.glass--style-opacity--medium .iptv-hud__program{background-color:rgba(0,0,0,0.6)}',
      'body.glass--style-opacity--blacked .iptv-hud__menu,body.glass--style-opacity--blacked .iptv-hud__program{background-color:rgba(0,0,0,0.85)}',
      '.iptv-details__desc{padding:0 0 1.6em 4.9em;opacity:0;transition:all .2s}.iptv-details__desc.visible{opacity:1}.iptv-details__desc-title{font-size:1.6em;font-weight:600}',
      '.iptv-details__desc-time{font-size:1.1em;color:rgba(255,255,255,.5);margin-top:.2em}.iptv-details__desc-text{font-size:1.15em;font-weight:300;margin-top:.8em;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden;color:rgba(255,255,255,.8)}',
      'body.iptv-tv .iptv-channel:hover,body.iptv-tv .iptv-channel.focus{outline:2px solid #fff;outline-offset:-2px}',
      'body.iptv-tv .iptv-channel,body.iptv-tv .iptv-channel *{transition:none !important}',
      'body.iptv-tv .iptv-hud__menu,body.iptv-tv .iptv-hud__program{-webkit-backdrop-filter:none !important;backdrop-filter:none !important;background-color:rgba(0,0,0,0.85)}',
      'body.iptv-no-hover .iptv-channel__icons,body.iptv-no-hover .iptv-list__ico{opacity:1}',
      'body.iptv-design-adaptive_lite .iptv-content__menu{width:24%;padding-right:2em}',
      'body.iptv-design-adaptive_lite .iptv-content__channels{width:44%}',
      'body.iptv-design-adaptive_lite .iptv-content__details{width:32%;padding-left:2em}',
      'body.iptv-design-adaptive_lite .iptv-channels{display:flex;flex-wrap:wrap;padding:0.5em}',
      'body.iptv-design-adaptive_lite .iptv-channel{width:calc(50% - 0.5em);margin:0.25em !important;height:3.8em;background:#1c1c1e;border:1px solid #2c2c2e;border-radius:0.4em;box-shadow:none !important;transition:none !important}',
      'body.iptv-design-adaptive_lite .iptv-channel__logo-box{width:2.6em;height:2.6em;border-radius:0.3em;background:#121214;border:none;margin-right:0.65em;box-shadow:none !important}',
      'body.iptv-design-adaptive_lite .iptv-channel__chn,body.iptv-design-adaptive_lite .iptv-channel__prog,body.iptv-design-adaptive_lite .iptv-channel__progress{display:none}',
      'body.iptv-design-adaptive_lite .iptv-channel__name{font-size:1.05em}',
      'body.iptv-design-adaptive_lite .iptv-channel.focus{background:#ffffff;color:#000000;border-color:#ffffff;transform:none !important}',
      '@media screen and (max-width:1100px){body.iptv-design-adaptive_lite .iptv-channel{width:calc(100% - 0.5em)}}',
      'body.iptv-design-adaptive_pro .iptv-content__menu{width:24%;padding-right:2em}',
      'body.iptv-design-adaptive_pro .iptv-content__channels{width:44%}',
      'body.iptv-design-adaptive_pro .iptv-content__details{width:32%;padding-left:2em}',
      'body.iptv-design-adaptive_pro .iptv-channels{display:flex;flex-wrap:wrap;padding:0.65em}',
      'body.iptv-design-adaptive_pro .iptv-channel{width:calc(50% - 0.8em);margin:0.4em !important;height:5.4em;border-radius:1.05em;background:linear-gradient(145deg,rgba(255,255,255,0.14) 0%,rgba(255,255,255,0.04) 100%);border:1px solid rgba(255,255,255,0.12);border-top-color:rgba(255,255,255,0.28);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 6px 20px rgba(0,0,0,0.28);transition:transform 0.22s cubic-bezier(0.2,0.8,0.2,1),box-shadow 0.22s ease,background 0.22s ease,border-color 0.22s ease}',
      'body.iptv-design-adaptive_pro .iptv-channel__logo-box{width:3.7em;height:3.7em;border-radius:0.8em;background:rgba(12,14,20,0.55);border:1px solid rgba(255,255,255,0.14);box-shadow:inset 0 1px 2px rgba(255,255,255,0.15),0 2px 8px rgba(0,0,0,0.3);margin-right:0.9em;padding:0.4em}',
      'body.iptv-design-adaptive_pro .iptv-channel__chn{display:none}',
      'body.iptv-design-adaptive_pro .iptv-channel__name{font-size:1.14em;font-weight:700;letter-spacing:0.01em}',
      'body.iptv-design-adaptive_pro .iptv-channel__prog{font-size:0.86em;margin-top:0.32em;opacity:0.75}',
      'body.iptv-design-adaptive_pro .iptv-channel__progress{height:4px;background:rgba(255,255,255,0.1)}',
      'body.iptv-design-adaptive_pro .iptv-channel__progress>div{background:linear-gradient(90deg,#38bdf8,#818cf8,#c084fc);box-shadow:0 0 8px rgba(56,189,248,0.6)}',
      'body.iptv-design-adaptive_pro .iptv-channel.active{background:linear-gradient(145deg,rgba(56,189,248,0.22),rgba(129,140,248,0.1));border-color:rgba(125,211,252,0.5)}',
      'body.iptv-design-adaptive_pro .iptv-channel.focus{background:linear-gradient(135deg,#ffffff 0%,#eef2ff 100%);color:#0f172a;border-color:#ffffff;transform:translateY(-3px) scale(1.02);box-shadow:0 14px 32px rgba(0,0,0,0.55),0 0 0 2px rgba(255,255,255,0.45)}',
      'body.iptv-design-adaptive_pro .iptv-channel.focus .iptv-channel__logo-box:not(.is-fallback){background:rgba(15,23,42,0.06);border-color:rgba(15,23,42,0.12);box-shadow:none}',
      'body.iptv-design-adaptive_pro .iptv-channel.focus .iptv-channel__progress>div{background:linear-gradient(90deg,#0284c7,#4f46e5);box-shadow:none}',
      '@media screen and (min-width:1750px){body.iptv-design-adaptive_pro .iptv-channel{width:calc(33.333% - 0.8em)}}',
      '@media screen and (max-width:1150px){body.iptv-design-adaptive_pro .iptv-channel{width:calc(100% - 0.8em)}}',
      'body.iptv-tv.iptv-design-adaptive_pro .iptv-channel{-webkit-backdrop-filter:none !important;backdrop-filter:none !important;transition:none !important}',
      
      '.navigation-bar{transition:transform 0.25s ease,opacity 0.25s ease}',
      '@media screen and (max-width:960px) and (orientation:portrait){.iptv-mobile{height:100% !important;margin:0 !important;padding:0 !important}.iptv-mobile .iptv-content{display:flex !important;flex-direction:column !important;height:calc(100vh - var(--iptv-top-h, 3.4em) - var(--iptv-bot-h, 0px)) !important;height:calc(100dvh - var(--iptv-top-h, 3.4em) - var(--iptv-bot-h, 0px)) !important;padding:0 !important;margin:0 !important;overflow:hidden !important}.iptv-mobile .iptv-content__menu{order:1 !important;width:100% !important;height:auto !important;min-height:0 !important;max-height:4.2em !important;padding:0.35em 0.65em !important;flex:0 0 auto !important;overflow:hidden !important}.iptv-mobile .iptv-content__menu>.scroll,.iptv-mobile .iptv-content__menu .scroll__content,.iptv-mobile .iptv-content__menu .scroll__body,.iptv-mobile .iptv-content__menu .layer--wheight,.iptv-mobile .iptv-menu,.iptv-mobile .iptv-menu__body{height:auto !important;min-height:0 !important;max-height:none !important;padding:0 !important;margin:0 !important;transform:none !important}.iptv-mobile .iptv-menu__list{display:flex !important;flex-direction:row !important;align-items:center !important;overflow-x:auto !important;-webkit-overflow-scrolling:touch;touch-action:pan-x !important;gap:0.45em !important;padding:0.15em 0 !important}.iptv-mobile .iptv-menu__list-item{flex-shrink:0 !important;margin:0 !important;padding:0.55em 0.85em !important;font-size:1.08em !important;border-radius:0.8em !important;background:rgba(255,255,255,0.06) !important;opacity:0.82 !important}.iptv-mobile .iptv-menu__list-item.active,.iptv-mobile .iptv-menu__list-item.focus{opacity:1 !important;background:#fff !important;color:#000 !important;font-weight:600 !important}.iptv-mobile .iptv-content__details{order:2 !important;position:relative !important;z-index:45 !important;pointer-events:auto !important;flex:0 0 auto !important;width:100% !important;height:auto !important;min-height:0 !important;margin:0 !important;padding:0.48em 2.2em 0.48em 0.85em !important;background:linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.04)) !important;border-top:1px solid rgba(255,255,255,0.12) !important;border-bottom:1px solid rgba(255,255,255,0.12) !important;cursor:pointer !important;box-sizing:border-box !important}.iptv-mobile .iptv-content__details::after{content:"▾";position:absolute;right:0.75em;top:0.55em;font-size:1.15em;opacity:0.65;transition:transform 0.2s ease}.iptv-mobile .iptv-content__details.is-expanded::after{transform:rotate(180deg)}.iptv-mobile .iptv-content__details.is-expanded{background:rgba(14,18,28,0.96) !important;-webkit-backdrop-filter:blur(16px) !important;backdrop-filter:blur(16px) !important;box-shadow:0 12px 32px rgba(0,0,0,0.65) !important}.iptv-mobile .iptv-details{height:auto !important;min-height:0 !important;padding:0 !important;-webkit-mask-image:none !important;mask-image:none !important}.iptv-mobile .iptv-details__play{font-size:0.78em !important;margin-bottom:0.12em !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.iptv-mobile .iptv-details__title{font-size:1.08em !important;line-height:1.15 !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.iptv-mobile .iptv-details__desc{display:none !important}.iptv-mobile .iptv-details__program{display:none !important;max-height:38vh !important;overflow-y:auto !important;-webkit-overflow-scrolling:touch;touch-action:pan-y !important;margin-top:0.55em !important;padding-top:0.55em !important;border-top:1px solid rgba(255,255,255,0.1) !important}.iptv-mobile .iptv-content__details.is-expanded .iptv-details__program{display:block !important;height:auto !important;min-height:10em !important;max-height:56vh !important;overflow-y:auto !important;-webkit-overflow-scrolling:touch !important;touch-action:pan-y !important;opacity:1 !important;visibility:visible !important;padding-bottom:1.5em !important}.iptv-mobile .iptv-content__details.is-expanded .iptv-details__list{display:block !important}.iptv-mobile .iptv-details__program .iptv-program{font-size:1.06em !important;line-height:1.35 !important;padding:0.55em 0.2em !important;border-bottom:1px solid rgba(255,255,255,0.06) !important}.iptv-mobile .iptv-details__program .iptv-program__time{width:4.4em !important;font-weight:600 !important;opacity:0.85 !important}.iptv-mobile .iptv-details__program .iptv-program-date{padding-left:0 !important;font-size:0.85em !important;margin:0.4em 0 !important}.iptv-mobile .iptv-content__channels{order:3 !important;width:100% !important;flex:1 1 auto !important;height:auto !important;min-height:0 !important;overflow-y:auto !important;-webkit-overflow-scrolling:touch;touch-action:pan-y !important;padding:0.45em 0.65em 0.8em 0.65em !important}.iptv-mobile .iptv-content__channels .scroll,.iptv-mobile .iptv-content__channels .scroll__content,.iptv-mobile .iptv-content__channels .scroll__body{width:100% !important;height:auto !important;min-height:0 !important;display:block !important;transform:none !important;padding:0 !important}.iptv-mobile .iptv-channel .iptv-channel__logo-box{width:2.5em !important;height:2.5em !important;padding:0.2em !important;display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;overflow:hidden !important;box-sizing:border-box !important;margin:0 0.7em 0 0 !important}.iptv-mobile .iptv-channel .iptv-channel__brand{font-size:0.44em !important;line-height:1 !important;margin-bottom:0.15em !important;max-width:100% !important}.iptv-mobile .iptv-channel .iptv-channel__simb{font-size:0.92em !important;line-height:1 !important;letter-spacing:-0.03em !important;white-space:nowrap !important}.iptv-mobile .iptv-channels{display:flex !important;flex-direction:column !important;flex-wrap:nowrap !important;padding:0 !important;width:100% !important;height:auto !important}.iptv-mobile .iptv-channel{display:flex !important;visibility:visible !important;width:100% !important;height:3.6em !important;margin:0 0 0.35em 0 !important;flex-shrink:0 !important;opacity:1 !important}.iptv-mobile .iptv-channel__body{flex-direction:row !important;justify-content:flex-start !important;text-align:left !important;padding:0 2.2em 0 0.6em !important;width:100% !important;box-sizing:border-box !important}.iptv-mobile .iptv-channel__info{min-width:0 !important;flex:1 1 auto !important}.iptv-mobile .iptv-channel__title-row{display:flex !important;align-items:center !important;min-width:0 !important;max-width:100% !important}.iptv-mobile .iptv-channel__name{font-size:0.96em !important;min-width:0 !important;overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important}.iptv-mobile .iptv-channel__prog{min-width:0 !important;max-width:100% !important;overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important}.iptv-mobile .iptv-channel__chn{display:none !important}body.iptv-design-minimal .iptv-mobile .iptv-channel{height:2.8em !important;margin-bottom:0.2em !important}body.iptv-design-minimal .iptv-mobile .iptv-channel .iptv-channel__logo-box{width:1.9em !important;height:1.9em !important}body.iptv-design-prisma .iptv-mobile .iptv-channel,body.iptv-design-adaptive_lite .iptv-mobile .iptv-channel{height:3.4em !important}body.iptv-design-large .iptv-mobile .iptv-channel,body.iptv-design-apple .iptv-mobile .iptv-channel{height:4.3em !important}body.iptv-design-tiles .iptv-mobile .iptv-channels,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channels{display:grid !important;grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:0.45em !important}body.iptv-design-grid3 .iptv-mobile .iptv-channels,body.iptv-design-grid4 .iptv-mobile .iptv-channels{display:grid !important;grid-template-columns:repeat(3,minmax(0,1fr)) !important;gap:0.38em !important}body.iptv-design-tiles .iptv-mobile .iptv-channel,body.iptv-design-grid3 .iptv-mobile .iptv-channel,body.iptv-design-grid4 .iptv-mobile .iptv-channel,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel{width:100% !important;min-width:0 !important;height:5.0em !important;margin:0 !important}body.iptv-design-tiles .iptv-mobile .iptv-channel .iptv-channel__body,body.iptv-design-grid3 .iptv-mobile .iptv-channel .iptv-channel__body,body.iptv-design-grid4 .iptv-mobile .iptv-channel .iptv-channel__body,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel .iptv-channel__body{flex-direction:column !important;justify-content:center !important;align-items:center !important;text-align:center !important;padding:0.35em 0.45em !important;width:100% !important;box-sizing:border-box !important}body.iptv-design-tiles .iptv-mobile .iptv-channel .iptv-channel__logo-box,body.iptv-design-grid3 .iptv-mobile .iptv-channel .iptv-channel__logo-box,body.iptv-design-grid4 .iptv-mobile .iptv-channel .iptv-channel__logo-box,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel .iptv-channel__logo-box{margin:0 0 0.28em 0 !important;width:2.3em !important;height:2.3em !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__info,body.iptv-design-grid3 .iptv-mobile .iptv-channel__info,body.iptv-design-grid4 .iptv-mobile .iptv-channel__info,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__info{width:100% !important;min-width:0 !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__title-row,body.iptv-design-grid3 .iptv-mobile .iptv-channel__title-row,body.iptv-design-grid4 .iptv-mobile .iptv-channel__title-row,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__title-row{justify-content:center !important;width:100% !important;max-width:100% !important;gap:0.22em !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__name,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__name{font-size:0.84em !important}body.iptv-design-grid3 .iptv-mobile .iptv-channel__name,body.iptv-design-grid4 .iptv-mobile .iptv-channel__name{font-size:0.75em !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__badge,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__badge{font-size:0.54em !important;padding:0.1em 0.28em !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__icons,body.iptv-design-grid3 .iptv-mobile .iptv-channel__icons,body.iptv-design-grid4 .iptv-mobile .iptv-channel__icons,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__icons{top:0.35em !important;right:0.4em !important;font-size:0.85em !important}body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__prog,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__progress,body.iptv-design-grid3 .iptv-mobile .iptv-channel__badge,body.iptv-design-grid4 .iptv-mobile .iptv-channel__badge{display:none !important}}@media screen and (max-width:1180px) and (orientation:landscape){.iptv-mobile .iptv-content{display:flex !important;flex-direction:row !important;box-sizing:border-box !important;width:100% !important;height:calc(100vh - var(--iptv-top-h,3.2em) - var(--iptv-bot-h,0px)) !important;height:calc(100dvh - var(--iptv-top-h,3.2em) - var(--iptv-bot-h,0px)) !important;padding:0.3em 0.6em 0.3em max(0.6em, env(safe-area-inset-left,0px)) !important;gap:0.5em !important;overflow:hidden !important;pointer-events:auto !important}.iptv-mobile .iptv-content__menu,.iptv-mobile .iptv-content__channels,.iptv-mobile .iptv-content__details{touch-action:pan-y !important;-webkit-overflow-scrolling:touch !important;pointer-events:auto !important}.iptv-mobile .iptv-content__menu .scroll,.iptv-mobile .iptv-content__menu .scroll__content,.iptv-mobile .iptv-content__menu .scroll__body,.iptv-mobile .iptv-content__details .scroll,.iptv-mobile .iptv-content__details .scroll__content,.iptv-mobile .iptv-content__details .scroll__body{height:auto !important;min-height:0 !important;transform:none !important;overflow:visible !important;pointer-events:auto !important}.iptv-mobile .iptv-details__desc{display:none !important}.iptv-mobile .iptv-content__menu{order:1 !important;flex:0 0 24% !important;width:24% !important;min-width:0 !important;height:100% !important;max-height:none !important;overflow-y:auto !important;overflow-x:hidden !important;-webkit-overflow-scrolling:touch;padding:0 0 3.6em 0 !important;box-sizing:border-box !important}.iptv-mobile .iptv-menu__list{display:flex !important;flex-direction:column !important;align-items:stretch !important;overflow-x:hidden !important;gap:0.25em !important;width:100% !important;box-sizing:border-box !important}.iptv-mobile .iptv-menu__list-item{width:100% !important;max-width:100% !important;min-width:0 !important;padding:0.42em 0.55em !important;font-size:0.88em !important;box-sizing:border-box !important;overflow:hidden !important}.iptv-mobile .iptv-menu__list-item>div:not(.iptv-menu__list-item-icon){flex:1 1 auto !important;min-width:0 !important;overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important}.iptv-mobile .iptv-menu__list-item>span{padding-left:0.45em !important;font-size:0.88em !important;flex-shrink:0 !important}.iptv-mobile .iptv-content__channels{order:2 !important;flex:1 1 44% !important;width:44% !important;min-width:0 !important;height:100% !important;overflow-y:auto !important;-webkit-overflow-scrolling:touch;padding:0 0 2.5em 0 !important;box-sizing:border-box !important}.iptv-mobile .iptv-content__channels .scroll,.iptv-mobile .iptv-content__channels .scroll__content,.iptv-mobile .iptv-content__channels .scroll__body{transform:none !important;width:100% !important;height:auto !important}body.iptv-design-grid3 .iptv-mobile .iptv-channels,body.iptv-design-grid4 .iptv-mobile .iptv-channels{grid-template-columns:repeat(2,minmax(0,1fr)) !important}.iptv-mobile .iptv-content__details{order:3 !important;flex:0 0 30% !important;width:30% !important;min-width:0 !important;height:100% !important;overflow:hidden !important;padding:0.5em 0.65em !important;background:rgba(255,255,255,0.04) !important;border:none !important;border-left:1px solid rgba(255,255,255,0.12) !important;border-radius:0.8em !important;box-sizing:border-box !important}.iptv-mobile .iptv-details{height:100% !important;display:flex !important;flex-direction:column !important;-webkit-mask-image:none !important;mask-image:none !important}.iptv-mobile .iptv-details__title{font-size:1.35em !important;white-space:normal !important;flex-shrink:0 !important}.iptv-mobile .iptv-details__program{display:block !important;flex:1 1 auto !important;height:auto !important;max-height:none !important;overflow-y:auto !important;-webkit-overflow-scrolling:touch !important;padding-top:0.5em !important;padding-bottom:2em !important}body.iptv-design-tiles .iptv-mobile .iptv-channels,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channels,body.iptv-design-grid3 .iptv-mobile .iptv-channels,body.iptv-design-grid4 .iptv-mobile .iptv-channels{display:grid !important;grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:0.4em !important}body.iptv-design-tiles .iptv-mobile .iptv-channel,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel,body.iptv-design-grid3 .iptv-mobile .iptv-channel,body.iptv-design-grid4 .iptv-mobile .iptv-channel{width:100% !important;min-width:0 !important;height:4.8em !important;margin:0 !important}body.iptv-design-tiles .iptv-mobile .iptv-channel .iptv-channel__body,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel .iptv-channel__body,body.iptv-design-grid3 .iptv-mobile .iptv-channel .iptv-channel__body,body.iptv-design-grid4 .iptv-mobile .iptv-channel .iptv-channel__body{flex-direction:column !important;justify-content:center !important;align-items:center !important;text-align:center !important;padding:0.3em 0.4em !important;width:100% !important;box-sizing:border-box !important}body.iptv-design-tiles .iptv-mobile .iptv-channel .iptv-channel__logo-box,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel .iptv-channel__logo-box,body.iptv-design-grid3 .iptv-mobile .iptv-channel .iptv-channel__logo-box,body.iptv-design-grid4 .iptv-mobile .iptv-channel .iptv-channel__logo-box{margin:0 0 0.25em 0 !important;width:2.2em !important;height:2.2em !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__info,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__info,body.iptv-design-grid3 .iptv-mobile .iptv-channel__info,body.iptv-design-grid4 .iptv-mobile .iptv-channel__info{width:100% !important;min-width:0 !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__title-row,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__title-row,body.iptv-design-grid3 .iptv-mobile .iptv-channel__title-row,body.iptv-design-grid4 .iptv-mobile .iptv-channel__title-row{justify-content:center !important;width:100% !important;max-width:100% !important}body.iptv-design-tiles .iptv-mobile .iptv-channel__name,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel__name,body.iptv-design-grid3 .iptv-mobile .iptv-channel__name,body.iptv-design-grid4 .iptv-mobile .iptv-channel__name{font-size:0.8em !important;min-width:0 !important;overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important}}.iptv-mobile .iptv-channel{opacity:1 !important;visibility:visible !important}body.mui-mobile .player-panel-iptv__playlist,body.mui-mobile .player-panel-iptv__button.button--playlist,body.mui-mobile .player-panel-iptv-item__playlist,.player-panel-iptv-item__img,.player-panel-iptv-item__ico,.player-panel-iptv-item__icon{display:none !important}.player-panel-iptv-item__prog-item{white-space:normal !important;line-height:1.25 !important;max-width:100% !important}@media screen and (max-width:960px){.player-panel-iptv-item__num,.player-panel-iptv-item__left,.player-panel-iptv__button{min-width:3.4em !important;min-height:4.2em !important;padding:0.4em !important;z-index:30 !important;pointer-events:auto !important;touch-action:manipulation !important}}.player-panel-iptv-item__prog-item>span{display:-webkit-box !important;-webkit-line-clamp:2 !important;-webkit-box-orient:vertical !important;overflow:hidden !important;white-space:normal !important;word-break:break-word !important}@media screen and (max-width:960px){.player-panel-iptv-item__info{min-width:0 !important;flex:1 1 auto !important;padding-right:0.5em !important}.player-panel-iptv-item__prog{width:100% !important;max-width:100% !important}.player-panel-iptv-item__prog-item{font-size:0.86em !important}}.iptv-menu__hd-desk{padding:0.42em 0.65em;margin-top:0.65em;border-radius:0.55em;font-size:0.95em;font-weight:700;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.16);opacity:0.75;flex-shrink:0}.iptv-menu__hd-desk.active{background:#fff;color:#000;opacity:1}.iptv-menu__hd-desk.focus{background:#fff;color:#000;opacity:1;transform:scale(1.06)}.iptv-details__bar{display:block;width:100%;height:3px;border-radius:2px;background:rgba(255,255,255,0.1);margin-top:0.8em;opacity:0;transition:opacity 0.25s ease;overflow:hidden}.iptv-details__bar.visible{opacity:1}.iptv-details__bar>div{height:100%;width:0;background:linear-gradient(90deg,#38bdf8,#818cf8);transition:width 0.4s ease}.iptv-mobile .iptv-details__bar{display:block !important;position:absolute;left:0;right:0;bottom:0;height:2px;background:rgba(255,255,255,0.08);opacity:0;transition:opacity 0.2s ease}.iptv-mobile .iptv-details__bar.visible{opacity:1}.iptv-mobile .iptv-details__bar>div{height:100%;width:0;background:linear-gradient(90deg,#38bdf8,#818cf8);transition:width 0.4s ease}.iptv-mobile .iptv-menu__hd-toggle{font-weight:700 !important;letter-spacing:0.04em;padding:0.55em 0.75em !important;border:1px solid rgba(255,255,255,0.16) !important}.iptv-scroll-top{position:fixed;right:0.85em;bottom:calc(4.9em + env(safe-area-inset-bottom,0px));z-index:25;width:2.5em;height:2.5em;border-radius:50%;background:rgba(255,255,255,0.9);color:#000;font-size:1.15em;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 16px rgba(0,0,0,0.45);opacity:0;pointer-events:none;transform:translateY(10px);transition:opacity 0.2s ease,transform 0.2s ease;cursor:pointer}.iptv-scroll-top.visible{opacity:1;pointer-events:auto;transform:translateY(0)}body.settings--open .iptv-scroll-top,body.selectbox--open .iptv-scroll-top,body.modal--open .iptv-scroll-top{opacity:0 !important;pointer-events:none !important}@supports not (display: grid){body.iptv-design-tiles .iptv-mobile .iptv-channels,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channels,body.iptv-design-grid3 .iptv-mobile .iptv-channels,body.iptv-design-grid4 .iptv-mobile .iptv-channels{display:flex !important;flex-wrap:wrap !important}body.iptv-design-tiles .iptv-mobile .iptv-channel,body.iptv-design-adaptive_pro .iptv-mobile .iptv-channel{width:calc(50% - 0.3em) !important}body.iptv-design-grid3 .iptv-mobile .iptv-channel,body.iptv-design-grid4 .iptv-mobile .iptv-channel{width:calc(33.33% - 0.3em) !important}}'];
    Lampa.Template.add('cub_iptv_style', '<style>' + css.join('') + '</style>');
  }

  var Templates = {
    init: init$2
  };
  function init$1() {
    Compat.paramsTrigger('iptv_guide_update_after_start', false);
    Compat.paramsTrigger('iptv_guide_custom', false);
    Compat.paramsInput('iptv_guide_url', '');
    Compat.paramsSelect('iptv_guide_interval', {
      '0': '#{iptv_param_guide_update_custom}',
      '1': '1',
      '2': '2',
      '3': '3',
      '5': '5',
      '8': '8',
      '12': '12',
      '18': '18',
      '24': '24 / 1',
      '48': '48 / 2',
      '72': '72 / 3',
      '96': '96 / 4',
      '120': '120 / 5',
      '144': '144 / 6',
      '168': '168 / 7'
    }, '24');
    Compat.paramsSelect('iptv_guide_save', {
      '1': '1',
      '2': '2',
      '3': '3',
      '4': '4',
      '5': '5',
      '6': '6',
      '7': '7',
      '14': '14'
    }, '3');
    Lampa.Settings.listener.follow('open', function (e) {
      if (e.name == 'iptv') {
        if (!Compat.premium()) {
          var body = e.body.find('.scroll__body > div');
          var info = $("<div class=\"settings-param selector\" data-type=\"button\" data-static=\"true\">\n                    <div class=\"settings-param__name\">".concat(Lampa.Lang.translate('account_premium_more'), "</div>\n                    <div class=\"settings-param__descr\">").concat(Lampa.Lang.translate('iptv_premium'), "</div>\n                </div>"));
          info.on('hover:enter', Compat.showPremium);
          body.prepend('<div class="settings-param-title"><span>' + Lampa.Lang.translate('title_settings') + '</span></div>');
          body.prepend(info);
        }
      }

      if (e.name == 'iptv_guide') {
        var status = e.body.find('.update-guide-status');
        var parser = window.iptv_guide_update_process;

        var listen = function listen() {
          if (!parser) return;
          parser.follow('start', function (data) {
            status.find('.settings-param__name').text(Lampa.Lang.translate('iptv_guide_status_update'));
            status.find('.settings-param__value').text(Lampa.Lang.translate('iptv_guide_status_parsing') + ' ' + (data && data.percent >= 0 ? data.percent.toFixed(2) + '%' : Lampa.Lang.translate('iptv_guide_status_loading')));
          });
          parser.follow('percent', function (data) {
            status.find('.settings-param__value').text(Lampa.Lang.translate('iptv_guide_status_parsing') + ' ' + data.percent.toFixed(2) + '%');
          });
          parser.follow('finish', function (data) {
            status.find('.settings-param__name').text(Lampa.Lang.translate('iptv_guide_status_finish'));
            status.find('.settings-param__value').text(Lampa.Lang.translate('iptv_guide_status_channels') + ' - ' + data.count + ', ' + Lampa.Lang.translate('iptv_guide_status_date') + ' - ' + Lampa.Utils.parseTime(data.time).briefly);
          });
          parser.follow('error', function (data) {
            status.find('.settings-param__name').text(Lampa.Lang.translate('title_error'));
            status.find('.settings-param__value').text(data.text);
          });
        };

        e.body.find('.update-guide-now').on('hover:enter', function () {
          if (window.iptv_guide_update_process) return Compat.noty(Lampa.Lang.translate('iptv_guide_status_update_wait'));
          Guide.update(status);
          parser = window.iptv_guide_update_process;
          listen();
        });
        var last_status = Compat.object('iptv_guide_updated_status');

        if (last_status.type) {
          if (last_status.type == 'error') {
            status.find('.settings-param__name').text(Lampa.Lang.translate('title_error'));
            status.find('.settings-param__value').text(last_status.text);
          }

          if (last_status.type == 'finish') {
            status.find('.settings-param__value').text(Lampa.Lang.translate('iptv_guide_status_channels') + ' - ' + last_status.channels + ', ' + Lampa.Lang.translate('iptv_guide_status_date') + ' - ' + Lampa.Utils.parseTime(last_status.time).briefly);
          }
        }

        if (parser) listen();
      }
    });
    Lampa.SettingsApi.addComponent({
      component: 'iptv',
      icon: "<svg height=\"36\" viewBox=\"0 0 38 36\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n            <rect x=\"2\" y=\"8\" width=\"34\" height=\"21\" rx=\"3\" stroke=\"white\" stroke-width=\"3\"/>\n            <line x1=\"13.0925\" y1=\"2.34874\" x2=\"16.3487\" y2=\"6.90754\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n            <line x1=\"1.5\" y1=\"-1.5\" x2=\"9.31665\" y2=\"-1.5\" transform=\"matrix(-0.757816 0.652468 0.652468 0.757816 26.197 2)\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n            <line x1=\"9.5\" y1=\"34.5\" x2=\"29.5\" y2=\"34.5\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n        </svg>",
      name: 'IPTV'
    });

    Lampa.SettingsApi.addParam({ component: 'iptv', param: { type: 'title' }, field: { name: Lampa.Lang.translate('title_interface') || 'Внешний вид и список' } });
    Lampa.SettingsApi.addParam({
      component: 'iptv',
      param: { name: 'iptv_card_design', type: 'select', values: { apple: 'Apple TV (плашки + эфир)', adaptive_pro: 'Адаптивный: Премиум (красивый)', adaptive_lite: 'Адаптивный: Простой (для слабых ТВ)', prisma: 'Компактные плашки', large: 'Крупные карточки (эфир)', minimal: 'Минималистичный список', tiles: 'Сетка плиток (2 колонки)', grid3: 'Сетка плиток (3 колонки)', grid4: 'Сетка плиток (4 колонки)' }, "default": 'adaptive_lite' },
      field: { name: Lampa.Lang.translate('iptv_card_design_title') },
      onChange: function () {
        var m = Compat.field('iptv_card_design', 'adaptive_lite');
        document.body.classList.remove('iptv-design-adaptive_pro', 'iptv-design-adaptive_lite', 'iptv-design-apple', 'iptv-design-prisma', 'iptv-design-tiles', 'iptv-design-grid3', 'iptv-design-grid4', 'iptv-design-minimal', 'iptv-design-large');
        document.body.classList.add('iptv-design-' + m);
        if (window.cub_iptv_rebuild) window.cub_iptv_rebuild();
      }
    });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_channel_sort', type: 'select', values: { "default": '#{iptv_param_sort_default}', name: '#{iptv_param_sort_alphabet}', hd: '#{iptv_param_sort_hd}', hd_alpha: '#{iptv_param_sort_hd_alpha}' }, "default": 'name' }, field: { name: Lampa.Lang.translate('iptv_param_channel_sort') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_only_hd', type: 'trigger', "default": false }, field: { name: Lampa.Lang.translate('iptv_param_only_hd') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_view_in_main', type: 'trigger', "default": true }, field: { name: Lampa.Lang.translate('iptv_param_view_in_main') } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { type: 'title' }, field: { name: Lampa.Lang.translate('iptv_param_filters_title') } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_auto_groups', type: 'trigger', "default": true }, field: { name: Lampa.Lang.translate('iptv_param_auto_groups') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_adult_subgroups', type: 'trigger', "default": true }, field: { name: Lampa.Lang.translate('iptv_param_adult_subgroups') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_dedup_quality', type: 'trigger', "default": true }, field: { name: Lampa.Lang.translate('iptv_param_dedup_quality') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_default_quality', type: 'select', values: { "best": 'Наилучшее', "uhd": '4K', "fhd": 'FHD', "hd": 'HD', "sd": 'SD' }, "default": 'hd' }, field: { name: Lampa.Lang.translate('iptv_param_def_quality') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_hide_foreign', type: 'trigger', "default": true }, field: { name: Lampa.Lang.translate('iptv_param_hide_foreign') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_hide_orig_only', type: 'trigger', "default": false }, field: { name: Lampa.Lang.translate('iptv_param_hide_orig_only') }, onChange: function () { Filters.reload(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { type: 'button' }, field: { name: Lampa.Lang.translate('iptv_cats_title') }, onChange: function () { HiddenGroups.showManager(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { type: 'button' }, field: { name: Lampa.Lang.translate('iptv_moves_list') }, onChange: function () { Moves.showSelect(window.cub_iptv_raw_channels); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { type: 'button' }, field: { name: Lampa.Lang.translate('iptv_hidden_title') }, onChange: function () { HiddenChannels.showSelect(); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { type: 'title' }, field: { name: Lampa.Lang.translate('more') } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { type: 'button' }, field: { name: Lampa.Lang.translate('iptv_param_guide') }, onChange: function () { Lampa.Settings.create('iptv_guide', { onBack: function () { Lampa.Settings.create('iptv'); } }); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_favorite_save', type: 'select', values: { url: '#{iptv_param_save_favorite_url}', name: '#{iptv_param_save_favorite_name}' }, "default": 'url' }, field: { name: Lampa.Lang.translate('iptv_param_save_favorite') } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_favorite_sort', type: 'select', values: { add: '#{iptv_param_sort_add}', name: '#{iptv_param_sort_name}', view: '#{iptv_param_sort_view}' }, "default": 'add' }, field: { name: Lampa.Lang.translate('iptv_param_sort_favorite') }, onRender: function (item) { if (!Compat.premium()) { item.removeClass('selector'); item.append(Lampa.Template.get('cub_iptv_param_lock')); } }, onChange: function () {} });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_use_db', type: 'select', values: { indexdb: 'IndexedDB', storage: 'LocalStorage' }, "default": 'indexdb' }, field: { name: Lampa.Lang.translate('iptv_param_use_db') }, onChange: function () { Favorites.load().then(function () { document.querySelectorAll('.iptv-playlist-item').forEach(function (el) { Lampa.Utils.trigger(el, 'update'); }); }); } });
    Lampa.SettingsApi.addParam({ component: 'iptv', param: { name: 'iptv_sync_backup', type: 'trigger', "default": true }, field: { name: Lampa.Lang.translate('iptv_param_sync_backup') } });
  }

  var Settings = {
    init: init$1
  };
  function init() {
    var domain = (Lampa.Manifest && Lampa.Manifest.cub_site) || 'cub.rip';
    Lampa.Lang.add({
      iptv_noprogram: { ru: 'Нет программы', en: 'No program' },
      iptv_card_design_title: { ru: 'Дизайн карточек каналов', en: 'Channel card design' },
      iptv_hd_only_on: { ru: 'Фильтр: только HD / 4K', en: 'Filter: HD / 4K only' },
      iptv_hd_only_off: { ru: 'Показаны все каналы', en: 'All channels shown' },
      iptv_backup_switch: { ru: 'Переключение на резерв: ', en: 'Switching to backup: ' },
      iptv_noload_playlist: {
        ru: 'К сожалению, загрузка плейлиста не удалась. Возможно, ваш провайдер заблокировал загрузку из внешних источников.',
        en: 'Unfortunately, the playlist download failed. Your ISP may have blocked downloads from external sources.'
      },
      iptv_select_playlist: { ru: 'Выберите плейлист', en: 'Choose a playlist' },
      iptv_all_channels: { ru: 'Все каналы', en: 'All channels' },
      iptv_add_fav: { ru: 'Добавить в избранное', en: 'Add to favorites' },
      iptv_remove_fav: { ru: 'Убрать из избранного', en: 'Remove from favorites' },
      iptv_playlist_empty: {
        ru: 'К сожалению, на данный момент вы не добавили ни одного плейлиста. Чтобы начать просмотр контента, пожалуйста, перейдите на страницу <span class="iptv-link">' + domain + '/iptv</span> и добавьте хотя бы один плейлист.',
        en: 'Sorry, you haven\'t added any playlist yet. To start watching content, please go to <span class="iptv-link">' + domain + '/iptv</span> and add at least one playlist.'
      },
      iptv_select_playlist_text: {
        ru: 'Для того чтобы добавить свой плейлист, вам необходимо перейти на сайт <span class="iptv-link">' + domain + '/iptv</span> и добавить плейлист от вашего провайдера.',
        en: 'In order to add your playlist, you need to go to <span class="iptv-link">' + domain + '/iptv</span> and add a playlist from your provider.'
      },
      iptv_updated: { ru: 'Обновлено', en: 'Updated' },
      iptv_update: { ru: 'Обновление', en: 'Update' },
      iptv_active: { ru: 'Активно', en: 'Active' },
      iptv_yesterday: { ru: 'Вчера', en: 'Yesterday' },
      iptv_today: { ru: 'Сегодня', en: 'Today' },
      iptv_tomorrow: { ru: 'Завтра', en: 'Tomorrow' },
      iptv_loading: { ru: 'Метод загрузки', en: 'Download method' },
      iptv_params_cub: { ru: 'CUB', en: 'CUB' },
      iptv_params_lampa: { ru: 'Lampa', en: 'Lampa' },
      iptv_remove_cache: { ru: 'Удалить кэш', en: 'Delete cache' },
      iptv_remove_cache_descr: { ru: 'Удалить плейлист из кэша', en: 'Delete playlist from cache' },
      iptv_params_always: { ru: 'Всегда', en: 'Always' },
      iptv_params_hour: { ru: 'Каждый час', en: 'Each hour' },
      iptv_params_hour12: { ru: 'Каждые 12 часов', en: 'Every 12 hours' },
      iptv_params_day: { ru: 'Ежедневно', en: 'Daily' },
      iptv_params_week: { ru: 'Еженедельно', en: 'Weekly' },
      iptv_params_none: { ru: 'Никогда', en: 'Never' },
      iptv_update_app_title: { ru: 'Обновите приложение', en: 'Update the app' },
      iptv_update_app_text: {
        ru: 'К сожалению, для работы плагина необходимо обновить вашу лампу путём её перезагрузки. Она устарела и без этой процедуры плагин не будет функционировать.',
        en: 'Unfortunately, for the plugin to work, you need to update your lamp by rebooting it. It is outdated and without this procedure the plugin will not function.'
      },
      iptv_param_sort_add: { ru: 'По добавлению', en: 'By addition' },
      iptv_param_sort_name: { ru: 'По названию', en: 'By name' },
      iptv_param_sort_view: { ru: 'По просмотрам', en: 'By views' },
      iptv_param_sort_favorite: { ru: 'Сортировать избранное', en: 'Sort by favorite' },
      iptv_premium: {
        ru: 'Доступ к некоторым функциям возможен только при наличии подписки <b>CUB Premium</b>',
        en: 'Some features are only available with a <b>CUB Premium</b> subscription'
      },
      iptv_param_save_favorite: { ru: 'Метод хранения избранного', en: 'Favorite storage method' },
      iptv_param_save_favorite_url: { ru: 'По адресу канала', en: 'By channel URL' },
      iptv_param_save_favorite_name: { ru: 'По названию канала', en: 'By channel name' },
      iptv_param_use_db: { ru: 'Использовать базу данных', en: 'Use database' },
      iptv_param_guide: { ru: 'Телегид', en: 'TV Guide' },
      iptv_search_no_result: { ru: 'Нет результатов по запросу', en: 'No results found' },
      iptv_guide_status_update_wait: { ru: 'Идёт процесс обновления, подождите...', en: 'Updating process in progress, please wait...' },
      iptv_guide_status_update: { ru: 'Идёт обновление', en: 'Update in progress' },
      iptv_guide_status_parsing: { ru: 'Парсинг', en: 'Parsing' },
      iptv_guide_status_finish: { ru: 'Статус последнего обновления', en: 'Status of the last update' },
      iptv_guide_status_channels: { ru: 'Каналов', en: 'Channels' },
      iptv_guide_status_date: { ru: 'обновлено', en: 'updated' },
      iptv_guide_status_noupdates: { ru: 'Ещё нет обновлений', en: 'No updates yet' },
      iptv_guide_error_link: { ru: 'Укажите ссылку на телегид', en: 'Specify the TV guide link' },
      iptv_param_guide_custom_title: { ru: 'Использовать свою ссылку', en: 'Use your own link' },
      iptv_param_guide_custom_descr: {
        ru: 'Укажите свою ссылку на телегид, если не хотите использовать телегид от CUB',
        en: 'Specify your TV guide link if you do not want to use the CUB TV guide'
      },
      iptv_param_guide_url_descr: { ru: 'Укажите свою ссылку на телегид EPG', en: 'Specify your EPG TV guide link' },
      iptv_param_guide_interval_title: { ru: 'Интервал обновления', en: 'Update Interval' },
      iptv_param_guide_interval_descr: { ru: 'Через сколько часов обновлять телегид', en: 'How many hours to update the TV guide' },
      iptv_param_guide_update_after_start: { ru: 'Обновить при запуске приложения', en: 'Update on application startup' },
      iptv_param_guide_update_now: { ru: 'Обновить телегид', en: 'Update TV Guide Now' },
      iptv_param_guide_save_title: { ru: 'Число дней хранения', en: 'Number of Days to Keep' },
      iptv_param_guide_save_descr: { ru: 'Сколько дней хранить телегид в кэше', en: 'How many days to keep the TV guide in the cache' },
      iptv_param_guide_update_custom: { ru: 'Вручную', en: 'Manual' },
      iptv_need_update_app: { ru: 'Обновите приложение до последней версии', en: 'Update the application to the latest version' },
      iptv_channel_lock: { ru: 'Заблокировать', en: 'Lock' },
      iptv_channel_unlock: { ru: 'Разблокировать', en: 'Unlock' },
      iptv_about_text: {
        ru: 'Удобное приложение IPTV – откройте доступ к множеству каналов, фильмам и сериалам прямо на вашем телевизоре. Интуитивный интерфейс, легкая навигация, и безграничные возможности развлечений на вашем большом экране. Ваш личный портал в мир цифрового телевидения!',
        en: 'Convenient IPTV application - access a variety of channels, movies, and series directly on your television. Intuitive interface, easy navigation, and unlimited entertainment possibilities on your big screen. Your personal portal to the world of digital television!'
      },
      iptv_confirm_delete_playlist: { ru: 'Вы точно хотите удалить плейлист?', en: 'Are you sure you want to delete the playlist?' },
      iptv_cache_clear: { ru: 'Кэш удалён', en: 'Cache cleared' },
      iptv_playlist_deleted: { ru: 'Плейлист удалён', en: 'Playlist deleted' },
      iptv_playlist_add_set_url: { ru: 'Укажите URL плейлиста', en: 'Enter the playlist URL' },
      iptv_playlist_add_new: { ru: 'Добавить новый плейлист', en: 'Add new playlist' },
      iptv_playlist_change_name: { ru: 'Изменить название', en: 'Change name' },
      iptv_param_view_in_main: { ru: 'Показывать каналы на главной', en: 'Show channels on main page' },
      iptv_param_filters_title: { ru: 'Фильтры и сортировка', en: 'Filters and sorting' },
      iptv_param_only_hd: { ru: 'Только HD каналы', en: 'Only HD channels' },
      iptv_param_channel_sort: { ru: 'Порядок каналов', en: 'Channels order' },
      iptv_param_sort_default: { ru: 'Как в плейлисте', en: 'As in playlist' },
      iptv_param_sort_alphabet: { ru: 'По алфавиту', en: 'Alphabetical' },
      iptv_param_sort_hd: { ru: 'Сначала HD', en: 'HD first' },
      iptv_param_sort_hd_alpha: { ru: 'Сначала HD + алфавит', en: 'HD first + alphabetical' },
      iptv_param_auto_groups: { ru: 'Автоматические категории', en: 'Auto categories' },
      iptv_param_adult_subgroups: { ru: 'Подкатегории во «Взрослых»', en: 'Adult subcategories' },
      iptv_playlist_text_playlist: { ru: 'Текстовый плейлист', en: 'Text playlist' },
      iptv_hd_mark_add: { ru: 'Пометить как HD', en: 'Mark as HD' },
      iptv_hd_mark_remove: { ru: 'Снять отметку HD', en: 'Unmark HD' },
      iptv_hd_mark_added: { ru: 'Канал отмечен как HD', en: 'Channel marked as HD' },
      iptv_hd_mark_removed: { ru: 'Отметка HD снята', en: 'HD mark removed' },
      iptv_param_sync_backup: { ru: 'Синхронизировать с резервной копией Lampa', en: 'Sync with Lampa backup' },
      iptv_group_hide: { ru: 'Скрыть категорию', en: 'Hide category' },
      iptv_group_hidden_title: { ru: 'Скрытые категории', en: 'Hidden categories' },
      iptv_group_hidden_noty: { ru: 'Категория скрыта', en: 'Category hidden' },
      iptv_group_shown_noty: { ru: 'Категория снова видна', en: 'Category restored' },
      iptv_group_hidden_empty: { ru: 'Скрытых категорий нет', en: 'No hidden categories' },
      iptv_moves_list: { ru: 'Перемещённые каналы', en: 'Moved channels' },
      iptv_moves_reset_all: { ru: 'Сбросить все перемещения', en: 'Reset all moves' },
      iptv_moves_reset_folder: { ru: 'Сбросить все в папке', en: 'Reset all in folder' },
      iptv_moves_empty: { ru: 'Перемещённых каналов нет', en: 'No moved channels' },
      iptv_moves_reset_done: { ru: 'Перемещения сброшены', en: 'Moves reset' },
      iptv_request_error: { ru: 'Ошибка запроса', en: 'Request error' },
      iptv_parse_empty: { ru: 'Не удалось разобрать плейлист', en: 'Failed to parse playlist' },
      iptv_error_connect: { ru: 'Ошибка соединения', en: 'Connection error' },
      iptv_guide_status_loading: { ru: 'загрузка...', en: 'loading...' },
      iptv_quality_select: { ru: 'Качество канала', en: 'Channel quality' },
      iptv_quality_current: { ru: 'сейчас', en: 'current' },
      iptv_quality_changed: { ru: 'Выбор качества запомнен', en: 'Quality choice saved' },
      iptv_playlist_name_changed: { ru: 'Название плейлиста изменено', en: 'Playlist name changed' },
      iptv_playlist_text_changed: { ru: 'Текст плейлиста изменён', en: 'Playlist text changed' },
      iptv_playlist_url_changed: { ru: 'Ссылка плейлиста изменена', en: 'Playlist URL changed' },
      iptv_param_dedup_quality: { ru: 'Объединять по качеству', en: 'Merge by quality' },
      iptv_channel_hide: { ru: 'Скрыть канал', en: 'Hide channel' },
      iptv_channel_hidden_noty: { ru: 'Канал скрыт', en: 'Channel hidden' },
      iptv_hidden_title: { ru: 'Скрытые каналы', en: 'Hidden channels' },
      iptv_hidden_empty: { ru: 'Скрытых каналов нет', en: 'No hidden channels' },
      iptv_cats_title: { ru: 'Категории', en: 'Categories' },
      iptv_cats_count: { ru: 'Каналов', en: 'Channels' },
      iptv_cats_empty: { ru: 'Откройте плейлист, чтобы увидеть категории', en: 'Open a playlist to see categories' },
      iptv_hidden_restore_folder: { ru: 'Показать все из папки', en: 'Show all in folder' },
      iptv_hidden_restore_all: { ru: 'Показать все скрытые', en: 'Show all hidden' },
      iptv_hidden_restored_noty: { ru: 'Канал возвращён', en: 'Channel restored' },
      iptv_hidden_restored_all_noty: { ru: 'Все скрытые каналы возвращены', en: 'All hidden channels restored' },
      iptv_param_def_quality: { ru: 'Качество каналов по умолчанию', en: 'Default channel quality' },
      iptv_param_hide_foreign: { ru: 'Скрывать иностранные каналы (UA, US, UK, IT, PL и др.)', en: 'Hide foreign channels' },
      iptv_param_hide_orig_only: { ru: 'Скрывать orig-версии без основного канала', en: 'Hide standalone orig channels' },
      iptv_move_select: { ru: 'Переместить в папку', en: 'Move to folder' },
      iptv_move_auto: { ru: 'Автоматически (сброс)', en: 'Automatic (reset)' },
      iptv_move_done: { ru: 'Перемещено:', en: 'Moved:' },
      iptv_move_reset: { ru: 'Перемещение сброшено', en: 'Move reset' }
    });
  }

  var Lang$1 = {
    init: init
  };
  var Channel = function () {
    function Channel(data, playlist) {
      _classCallCheck(this, Channel);
      this.data = data;
      this.playlist = playlist;
    }

    _createClass(Channel, [{
      key: "build",
      value: function build() {
        this.card = Lampa.Template.js('cub_iptv_channel_main_board');
        this.icon = this.card.querySelector('.iptv-channel__ico') || {};
        this.card.addEventListener('visible', this.visible.bind(this));
      }
    }, {
      key: "image",
      value: function image() {
        var _this = this;
        this.icon.onload = function () {
          _this.card.classList.add('loaded');
          if (_this.data.logo.indexOf('epg.it999') == -1) {
            _this.card.addClass('small--icon');
          }
        };
        this.icon.onerror = function () {
          var simb = document.createElement('div');
          simb.addClass('iptv-channel__simb');
          simb.text(_this.data.name.length <= 3 ? _this.data.name.toUpperCase() : _this.data.name.replace(/[^a-zа-я0-9]/gi, '').toUpperCase()[0] || 'TV');
          var text = document.createElement('div');
          text.addClass('iptv-channel__name');
          text.text(Utils.clear(_this.data.name));
          _this.card.querySelector('.iptv-channel__body').append(simb);
          _this.card.querySelector('.iptv-channel__body').append(text);
        };
      }
    }, {
      key: "create",
      value: function create() {
        var _this2 = this;
        this.build();
        this.card.addEventListener('hover:focus', function () {
          if (_this2.onFocus) _this2.onFocus(_this2.card, _this2.data);
        });
        this.card.addEventListener('hover:hover', function () {
          if (_this2.onHover) _this2.onHover(_this2.card, _this2.data);
        });
        this.card.addEventListener('hover:enter', function () {
          var play = {
            title: _this2.data.name || '',
            url: _this2.data.url,
            tv: true
          };
          Compat.runas(Compat.field('player_iptv'));
          Lampa.Player.play(play);
          Lampa.Player.playlist(_this2.playlist.map(function (a) {
            return {
              title: a.name,
              url: a.url,
              tv: true
            };
          }));
        });
        this.image();
      }
    }, {
      key: "emit",
      value: function emit() {}
    }, {
      key: "use",
      value: function use() {}
    }, {
      key: "visible",
      value: function visible() {
        if (this.data.logo) this.icon.src = this.data.logo;else this.icon.onerror();
        if (this.onVisible) this.onVisible(this.card, this.data);
      }
    }, {
      key: "destroy",
      value: function destroy() {
        this.icon.onerror = function () {};
        this.icon.onload = function () {};
        this.icon.src = '';
        this.card.remove();
        this.card = null;
        this.icon = null;
      }
    }, {
      key: "render",
      value: function render(js) {
        return js ? this.card : $(this.card);
      }
    }]);

    return Channel;
  }();

  var __iptvCrashPanel = null;

  function __iptvCrash(type, message, stack) {
    try {
      var line = '';
      if (stack) {
        var parts = String(stack).split('\n');
        for (var i = 0; i < parts.length; i++) {
          if (parts[i].trim()) { line = parts[i].trim(); break; }
        }
      }
      var text = 'IPTV сбой [' + type + ']: ' + message + (line ? '\n' + line : '');
      if (!__iptvCrashPanel) {
        __iptvCrashPanel = document.createElement('div');
        __iptvCrashPanel.style.cssText = 'position:fixed;left:20px;bottom:20px;z-index:99999;max-width:80%;padding:12px 16px;background:rgba(200,30,30,.92);color:#fff;font:14px/1.5 monospace;border-radius:8px;white-space:pre-wrap;pointer-events:none;';
        document.body.appendChild(__iptvCrashPanel);
      }
      __iptvCrashPanel.textContent = text;
    } catch (e) {}
  }

  function __iptvWatch() {
    try {
      if (window.__iptvWatchInstalled) return;
      window.__iptvWatchInstalled = true;
      window.addEventListener('error', function (e) {
        var st = (e && e.error && e.error.stack) || (e && e.filename) || '';
        if (st && st.indexOf('iptv') < 0 && st.indexOf('cub_iptv') < 0) return;
        if (e && e.error) __iptvCrash('runtime', e.error.message || String(e.error), e.error.stack);
        else if (e && e.message) __iptvCrash('error', e.message, '');
      });
      window.addEventListener('unhandledrejection', function (e) {
        var r = e && e.reason;
        var st = (r && r.stack) || '';
        if (st && st.indexOf('iptv') < 0 && st.indexOf('cub_iptv') < 0) return;
        if (r) __iptvCrash('promise', r.message || String(r), r.stack);
      });
    } catch (e) {}
  }

  function startPlugin() {
    window.plugin_iptv_ready = true;
    try { if (document.body) document.body.classList.add("iptv-design-" + Compat.field("iptv_card_design", "adaptive_lite")); } catch (e) {}
    __iptvWatch();
    var manifest = {
      type: 'video',
      version: '1.2.0',
      name: 'IPTV',
      description: '',
      component: 'iptv',
      onMain: function onMain(data) {
        if (!Compat.field('iptv_view_in_main')) return { results: [] };
        var playlist = Lampa.Arrays.clone(Lampa.Storage.get('iptv_play_history_main_board', '[]')).reverse();
        return {
          results: playlist,
          title: Lampa.Lang.translate('title_continue'),
          nomore: true,
          line_type: 'iptv',
          cardClass: function cardClass(item) { return new Channel(item, playlist); }
        };
      }
    };
    if (Lampa.Manifest) {
      if (Array.isArray(Lampa.Manifest.plugins)) {
        Lampa.Manifest.plugins = Lampa.Manifest.plugins.filter(function (p) { return !(p && p.type == 'iptv'); });
        Lampa.Manifest.plugins.push(manifest);
      } else {
        Lampa.Manifest.plugins = manifest;
      }
    }

    if (Compat.ver() >= 300 && Lampa.ContentRows && typeof Lampa.ContentRows.add === 'function') {
      Lampa.ContentRows.add({
        index: 1,
        screen: ['main'],
        call: function call(params, screen) {
          if (!Compat.field('iptv_view_in_main')) return;
          var playlist = Lampa.Arrays.clone(Lampa.Storage.get('iptv_play_history_main_board', '[]')).reverse();
          return function (call) {
            playlist.forEach(function (item) {
              item.params = {
                createInstance: function createInstance(item) { return new Channel(item, playlist); }
              };
            });
            call({
              results: playlist,
              title: Lampa.Lang.translate('title_continue')
            });
          };
        }
      });
    }

    function add() {
      var button = $("<li class=\"menu__item selector\">\n            <div class=\"menu__ico\">\n                <svg height=\"36\" viewBox=\"0 0 38 36\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n                    <rect x=\"2\" y=\"8\" width=\"34\" height=\"21\" rx=\"3\" stroke=\"currentColor\" stroke-width=\"3\"/>\n                    <line x1=\"13.0925\" y1=\"2.34874\" x2=\"16.3487\" y2=\"6.90754\" stroke=\"currentColor\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n                    <line x1=\"1.5\" y1=\"-1.5\" x2=\"9.31665\" y2=\"-1.5\" transform=\"matrix(-0.757816 0.652468 0.652468 0.757816 26.197 2)\" stroke=\"currentColor\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n                    <line x1=\"9.5\" y1=\"34.5\" x2=\"29.5\" y2=\"34.5\" stroke=\"currentColor\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n                </svg>\n            </div>\n            <div class=\"menu__text\">".concat('IPTV', "</div>\n        </li>"));
      button.on('hover:enter', function () {
        if (Compat.iptvEnabled()) {
          if (Lampa.Activity.active() && Lampa.Activity.active().component == 'iptv') return Lampa.Activity.active().activity.component.playlist();
        }
        Lampa.Activity.push({
          url: '',
          title: 'IPTV',
          component: 'iptv',
          page: 1
        });
      });
      $('.menu .menu__list').eq(0).append(button);
      $('body').append(Lampa.Template.get('cub_iptv_style', {}, true)); document.body.classList.add("iptv-design-" + Compat.field("iptv_card_design", "adaptive_lite"));
    }

    Lang$1.init();
    Templates.init();
    Settings.init();
    EPG.init();
    setTimeout(function () { try { Guide.init(); } catch (ge) {} }, 4000);
    Lampa.Component.add('iptv', Component);

    if (window.appready) add();else {
      Lampa.Listener.follow('app', function (e) {
        if (e.type == 'ready') add();
      });
    }
  }

  if (!window.plugin_iptv_ready) {
    try {
      startPlugin();
    } catch (e) {
      console.error('IPTV: plugin init failed', e);
      try {
        if (Lampa.Noty && typeof Lampa.Noty.show === 'function') Lampa.Noty.show('IPTV: ошибка запуска плагина');
      } catch (e2) {}
    }
  }

})();
