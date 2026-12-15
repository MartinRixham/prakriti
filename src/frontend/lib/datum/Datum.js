// Datum.js 0.15.0: target/Datum.mjs from @datumjs/datum on npm, unmodified below this line.
// src/element/Elements.js
var Elements = class {
  #elements;
  constructor() {
    this.#elements = [];
  }
  add(element) {
    this.#elements.push(element);
  }
  removeOld() {
    const removed = [];
    for (let i = this.#elements.length - 1; i >= 0; i--) {
      const element = this.#elements[i];
      if (element.removedFromDocument()) {
        this.#elements.splice(i, 1);
        removed.push(element);
      }
    }
    return removed;
  }
  getElementEqualTo(element) {
    for (let i = 0; i < this.#elements.length; i++) {
      if (this.#elements[i].equals(element)) {
        return this.#elements[i];
      }
    }
  }
  contains(element) {
    for (let i = 0; i < this.#elements.length; i++) {
      if (this.#elements[i].equals(element)) {
        return true;
      }
    }
    return false;
  }
  empty() {
    const elements = this.#elements;
    this.#elements = [];
    return elements;
  }
  get() {
    return this.#elements;
  }
};
var Elements_default = Elements;

// src/tracking/Registry.js
var registry = [];
var registering = false;
var Registry = class {
  registerUpdaterAssigner(assigner) {
    if (registering) {
      registry.push(assigner);
    }
  }
  requestRegistrations() {
    registry = [];
    registering = true;
  }
  assignUpdater(dependant) {
    for (let i = 0; i < registry.length; i++) {
      registry[i](dependant);
    }
    registering = false;
  }
};
var Registry_default = Registry;

// src/tracking/Datum.js
function Datum(datum) {
  const properties = {
    datum,
    dependants: new Elements_default(),
    registry: new Registry_default()
  };
  function provider(value) {
    if (isNotValue(value)) {
      return get.call(properties);
    } else {
      set.call(properties, value);
    }
  }
  return provider;
}
function isNotValue(value) {
  return typeof value === "undefined" || isNode(value);
}
function isNode(value) {
  return value != null && typeof value == "object" && typeof value.nodeType == "number" && typeof value.nodeName == "string";
}
function get() {
  this.registry.registerUpdaterAssigner((dependant) => {
    this.dependants.add(dependant);
  });
  return this.datum;
}
function set(value) {
  this.datum = value;
  this.dependants.removeOld();
  updateDependants.call(this, value);
}
function updateDependants(value) {
  const dependantArray = this.dependants.get();
  for (let i = 0; i < dependantArray.length; i++) {
    dependantArray[i].call(value);
  }
}
var Datum_default = Datum;

// src/tracking/Dependant.js
var Dependant = class {
  #callback;
  #binding;
  #element;
  constructor(callback, binding, element) {
    this.#callback = callback;
    this.#binding = binding;
    this.#element = element;
  }
  call(value) {
    this.#callback(value);
  }
  removedFromDocument() {
    return this.#element.removedFromDocument();
  }
  equals(other) {
    return other.hasEqual(this.#binding, this.#element);
  }
  hasEqual(otherBinding, otherElement) {
    return this.#binding === otherBinding && this.#element.equals(otherElement);
  }
};
var Dependant_default = Dependant;

// src/callback/CallbackBinder.js
function CallbackBinder(binding) {
  const boundElements = new Elements_default();
  function provider() {
    return binding.test(this);
  }
  provider.applyBinding = function(element, model) {
    removeOldBindings(binding, boundElements);
    bindElements(element, model, binding, boundElements);
  };
  provider.removeBinding = function() {
    remove(binding, boundElements);
  };
  return provider;
}
function removeOldBindings(binding, boundElements) {
  const removed = boundElements.removeOld();
  for (let i = 0; i < removed.length; i++) {
    const element = removed[i].get();
    if (element) {
      binding.resetElement(element);
    }
  }
}
function bindElements(element, model, binding, boundElements) {
  if (element.get() && !boundElements.contains(element)) {
    binding.setUpElement(model, element.get());
    new Registry_default().requestRegistrations();
    binding.updateElement(model, element.get());
    createCallback(model, element, binding);
    boundElements.add(element);
  }
}
function createCallback(model, element, binding) {
  let running = false;
  function callback(value) {
    if (!running) {
      running = true;
      try {
        binding.updateElement(model, element.get(), value);
      } finally {
        running = false;
      }
    }
  }
  new Registry_default().assignUpdater(new Dependant_default(callback, binding, element));
}
function remove(binding, boundElements) {
  const elements = boundElements.empty();
  for (let i = 0; i < elements.length; i++) {
    const element = elements[i].get();
    if (element) {
      binding.resetElement(element);
    }
  }
}
var CallbackBinder_default = CallbackBinder;

// src/callback/binding/TextBinding.js
var TextBinding = class {
  #text;
  constructor(text) {
    this.#text = text;
  }
  setUpElement() {
  }
  updateElement(parentModel, element) {
    element.textContent = this.#text.call(parentModel, element);
  }
  resetElement(element) {
    element.textContent = "";
  }
  test(parentModel) {
    return {
      text: this.#text.bind(parentModel)
    };
  }
};
var TextBinding_default = TextBinding;

// src/callback/binding/ValueBinding.js
var ValueBinding = class {
  #value;
  #listeners;
  constructor(value) {
    this.#value = value;
    this.#listeners = [];
  }
  setUpElement(parentModel, element) {
    const listener = (event) => {
      this.#value.call(parentModel, event.target.value, element);
    };
    this.#listeners.push({ element, listener });
    element.addEventListener("change", listener);
  }
  updateElement(parentModel, element) {
    const value = this.#value.call(parentModel, void 0, element);
    if (value !== void 0) {
      element.value = value;
    }
  }
  resetElement(element) {
    this.#listeners = this.#listeners.filter(function(listener) {
      if (listener.element !== element) {
        return true;
      }
      element.removeEventListener("change", listener.listener);
      element.value = "";
      return false;
    });
  }
  test(parentModel) {
    return {
      value: this.#value.bind(parentModel)
    };
  }
};
var ValueBinding_default = ValueBinding;

// src/callback/binding/EventsBinding.js
var EventsBinding = class {
  #callbacks;
  #listeners;
  constructor(callbacks) {
    this.#callbacks = callbacks;
    this.#listeners = [];
  }
  setUpElement(model, element) {
    for (const key in this.#callbacks) {
      const callback = this.#callbacks[key];
      const listener = this.#createListener(model, element, callback);
      this.#listeners.push({ key, element, listener });
      element.addEventListener(key, listener);
    }
  }
  #createListener(model, element, callback) {
    return function(event) {
      callback.call(model, event, element);
    };
  }
  updateElement() {
  }
  resetElement(element) {
    this.#listeners = this.#listeners.filter(function(listener) {
      if (listener.element !== element) {
        return true;
      }
      element.removeEventListener(listener.key, listener.listener);
      return false;
    });
  }
  test(parentModel) {
    const events = {
      events: {}
    };
    for (const key in this.#callbacks) {
      events.events[key] = this.#callbacks[key].bind(parentModel);
    }
    if (this.#callbacks.click) {
      events.click = this.#callbacks.click.bind(parentModel);
    }
    return events;
  }
};
var EventsBinding_default = EventsBinding;

// src/callback/binding/InitBinding.js
var InitBinding = class {
  #init;
  constructor(init) {
    this.#init = init;
  }
  setUpElement(model, element) {
    this.#init.call(model, element);
  }
  updateElement() {
  }
  resetElement() {
  }
  test(parentModel) {
    return {
      init: this.#init.bind(parentModel)
    };
  }
};
var InitBinding_default = InitBinding;

// src/callback/binding/UpdateBinding.js
var UpdateBinding = class {
  #update;
  constructor(update) {
    this.#update = update;
  }
  setUpElement() {
  }
  updateElement(parentModel, element) {
    this.#update.call(parentModel, element);
  }
  resetElement() {
  }
  test(parentModel) {
    return {
      update: this.#update.bind(parentModel)
    };
  }
};
var UpdateBinding_default = UpdateBinding;

// src/callback/binding/VisibleBinding.js
var VisibleBinding = class {
  #visible;
  constructor(visible) {
    this.#visible = visible;
  }
  setUpElement() {
  }
  updateElement(parentModel, element) {
    element.hidden = !this.#visible.call(parentModel, element);
  }
  resetElement(element) {
    element.hidden = false;
  }
  test(parentModel) {
    return {
      visible: this.#visible.bind(parentModel)
    };
  }
};
var VisibleBinding_default = VisibleBinding;

// src/callback/binding/DestroyBinding.js
var DestroyBinding = class {
  #destroy;
  #parentModel;
  constructor(destroy) {
    this.#destroy = destroy;
  }
  setUpElement(model) {
    this.#parentModel = model;
  }
  updateElement() {
  }
  resetElement(element) {
    this.#destroy.call(this.#parentModel, element);
  }
  test(parentModel) {
    return {
      destroy: this.#destroy.bind(parentModel)
    };
  }
};
var DestroyBinding_default = DestroyBinding;

// src/callback/binding/ClassesBinding.js
var ClassesBinding = class {
  #callbacks;
  constructor(callbacks) {
    this.#callbacks = callbacks;
  }
  setUpElement() {
  }
  updateElement(parentModel, element) {
    const classes = this.#splitClasses(element);
    for (const key in this.#callbacks) {
      const index = classes.indexOf(key);
      if (this.#callbacks[key].call(parentModel, element)) {
        if (index < 0) {
          classes.push(key);
        }
      } else if (index + 1) {
        classes.splice(index, 1);
      }
    }
    element.className = classes.join(" ");
  }
  #splitClasses(element) {
    let classes;
    if (element.className) {
      classes = element.className.split(" ");
    } else {
      classes = [];
    }
    return classes;
  }
  resetElement() {
  }
  test(parentModel) {
    const classes = {
      classes: {}
    };
    for (const key in this.#callbacks) {
      classes.classes[key] = this.#callbacks[key].bind(parentModel);
    }
    return classes;
  }
};
var ClassesBinding_default = ClassesBinding;

// src/callback/Binding.js
function Binding(callbacks) {
  const bindings = [];
  if (callbacks.text) {
    bindings.push(new CallbackBinder_default(new TextBinding_default(callbacks.text)));
  }
  if (callbacks.value) {
    bindings.push(new CallbackBinder_default(new ValueBinding_default(callbacks.value)));
  }
  if (callbacks.click) {
    bindings.push(
      new CallbackBinder_default(new EventsBinding_default({ click: callbacks.click }))
    );
  }
  if (callbacks.events) {
    bindings.push(new CallbackBinder_default(new EventsBinding_default(callbacks.events)));
  }
  if (callbacks.init) {
    bindings.push(new CallbackBinder_default(new InitBinding_default(callbacks.init)));
  }
  if (callbacks.update) {
    bindings.push(new CallbackBinder_default(new UpdateBinding_default(callbacks.update)));
  }
  if (callbacks.destroy) {
    bindings.push(new CallbackBinder_default(new DestroyBinding_default(callbacks.destroy)));
  }
  if (callbacks.visible) {
    bindings.push(new CallbackBinder_default(new VisibleBinding_default(callbacks.visible)));
  }
  if (callbacks.classes) {
    bindings.push(new CallbackBinder_default(new ClassesBinding_default(callbacks.classes)));
  }
  function provider() {
    return mergeCallbacks(bindings, this);
  }
  provider.applyBinding = function(element, model) {
    for (let i = 0; i < bindings.length; i++) {
      bindings[i].applyBinding(element, model);
    }
  };
  provider.removeBinding = function() {
    for (let i = 0; i < bindings.length; i++) {
      bindings[i].removeBinding();
    }
  };
  return provider;
}
function mergeCallbacks(bindings, parentModel) {
  const handle = {};
  for (let i = 0; i < bindings.length; i++) {
    const callbacks = bindings[i].call(parentModel);
    for (const key in callbacks) {
      handle[key] = callbacks[key];
    }
  }
  return handle;
}
var Binding_default = Binding;

// src/callback/Classes.js
function Classes(callbacks) {
  return new CallbackBinder_default(new ClassesBinding_default(callbacks));
}
var Classes_default = Classes;

// src/callback/Click.js
function Click(click) {
  return new CallbackBinder_default(new EventsBinding_default({ click }));
}
var Click_default = Click;

// src/callback/Destroy.js
function Destroy(destroy) {
  return new CallbackBinder_default(new DestroyBinding_default(destroy));
}
var Destroy_default = Destroy;

// src/callback/Events.js
function Events(callbacks) {
  return new CallbackBinder_default(new EventsBinding_default(callbacks));
}
var Events_default = Events;

// src/callback/Init.js
function Init(init) {
  return new CallbackBinder_default(new InitBinding_default(init));
}
var Init_default = Init;

// src/callback/Text.js
function Text(text) {
  return new CallbackBinder_default(new TextBinding_default(text));
}
var Text_default = Text;

// src/callback/Update.js
function Update(update) {
  return new CallbackBinder_default(new UpdateBinding_default(update));
}
var Update_default = Update;

// src/callback/Value.js
function Value(value) {
  return new CallbackBinder_default(new ValueBinding_default(value));
}
var Value_default = Value;

// src/callback/Visible.js
function Visible(visible) {
  return new CallbackBinder_default(new VisibleBinding_default(visible));
}
var Visible_default = Visible;

// src/object/Serialisable.js
function Serialisable(model) {
  if (!model.toJSON) {
    model.toJSON = function() {
      return toJSON(model);
    };
  }
}
function toJSON(model) {
  let json = {};
  if (model instanceof Array) {
    json = [];
  }
  for (const key in model) {
    const property = model[key];
    if (property && property.toJSON && typeof property === "object" && (!property.applyBinding || property instanceof Array)) {
      json[key] = property.toJSON();
    } else if (property instanceof Array) {
      json[key] = toJSON(property);
    }
    if (!property || typeof property !== "object" && typeof property !== "function") {
      json[key] = property;
    }
  }
  return json;
}
var Serialisable_default = Serialisable;

// src/property/TransientProperty.js
var TransientProperty = class {
  #property;
  #binding;
  constructor(property, propertyType) {
    this.#property = property;
    if (property && this.#isBinding(property)) {
      this.#binding = property;
    } else if (property instanceof Array) {
      this.#binding = propertyType.createArrayBinding(property);
    } else if (property && typeof property === "object") {
      this.#binding = propertyType.createViewModel(property);
    }
  }
  #isBinding(object) {
    return object && object.applyBinding && object.removeBinding;
  }
  applyBinding(element, model, key) {
    if (this.#binding) {
      this.#binding.applyBinding(element, model, key);
    }
  }
  removeBinding() {
    if (this.#binding) {
      this.#binding.removeBinding();
    }
  }
  isOlderThan(other) {
    if (typeof this.#property === "object" || typeof other === "object") {
      return other && this.#property !== other;
    } else {
      return false;
    }
  }
};
var TransientProperty_default = TransientProperty;

// src/property/PermanentProperty.js
var PermanentProperty = class {
  #scope;
  #property;
  #propertyType;
  #propertyInjected;
  #objectBinding;
  constructor(property, propertyType, scope) {
    this.#scope = scope;
    this.#property = property;
    this.#propertyType = propertyType;
    this.#propertyInjected = false;
    if (typeof property === "object" && !this.#isBinding(property)) {
      this.#objectBinding = propertyType.createObjectBinding(scope);
    }
  }
  applyBinding(element, model, key) {
    if (typeof this.#property !== "function" && !this.#isBinding(this.#property) && !this.#propertyInjected) {
      this.#propertyType.injectProperty(this.#property, model, key);
      this.#propertyInjected = true;
    }
    if (this.#objectBinding) {
      this.#objectBinding.applyBinding(element, model, key);
    }
  }
  #isBinding(object) {
    return object && object.applyBinding && object.removeBinding;
  }
  removeBinding() {
    if (this.#objectBinding) {
      this.#objectBinding.removeBinding();
    }
  }
  hasScope(element) {
    return this.#scope.equals(element);
  }
};
var PermanentProperty_default = PermanentProperty;

// src/object/ObjectBinding.js
var ObjectBinding = class {
  #scope;
  #removed;
  #boundElements;
  constructor(scope) {
    this.#scope = scope;
    this.#removed = false;
    this.#boundElements = new Elements_default();
  }
  applyBinding(element, model, name) {
    const removed = this.#boundElements.removeOld();
    for (let i = 0; i < removed.length; i++) {
      removed[i].replaceChildren();
    }
    if (element.get()) {
      this.#bindElements(element, model, name);
    }
  }
  #bindElements(element, model, name) {
    if (this.#boundElements.contains(element)) {
      this.#updateElement(element, model && model[name]);
    } else {
      this.#boundElements.add(element.toObjectElement());
      new Registry_default().requestRegistrations();
      this.#updateElement(element, model && model[name]);
      this.#createCallback(this.#scope, element);
    }
  }
  #updateElement(element, model) {
    const objectElement = this.#boundElements.getElementEqualTo(element);
    if (model) {
      if (this.#removed) {
        this.#removed = false;
        objectElement.replaceChildren();
      }
    } else {
      this.#removed = true;
      objectElement.removeChildren();
    }
  }
  #createCallback(scope, element) {
    let running = false;
    function callback() {
      if (!running) {
        running = true;
        try {
          scope.rebind();
        } finally {
          running = false;
        }
      }
    }
    new Registry_default().assignUpdater(new Dependant_default(callback, this, element));
  }
  removeBinding() {
    const elements = this.#boundElements.empty();
    for (let i = 0; i < elements.length; i++) {
      elements[i].replaceChildren();
    }
  }
};
var ObjectBinding_default = ObjectBinding;

// src/array/method/Push.js
var Push = class {
  #model;
  #originalPush;
  constructor(model, elements, properties, propertyType) {
    this.#model = model;
    const originalPush = model.push;
    this.#originalPush = originalPush;
    model.push = function() {
      originalPush.apply(this, arguments);
      for (let i = 0; i < arguments.length; i++) {
        const property = new TransientProperty_default(arguments[i], propertyType);
        push(model, properties, elements, property);
      }
      model.subscribableLength = model.length;
      model.indexOf();
    };
  }
  unbind() {
    this.#model.push = this.#originalPush;
  }
};
function push(model, properties, elements, property) {
  properties.push(property);
  for (let j = 0; j < elements.length; j++) {
    const element = elements[j];
    const child = element.append();
    property.applyBinding(child, model);
  }
}
var Push_default = Push;

// src/array/method/Pop.js
var Pop = class {
  #model;
  #originalPop;
  constructor(model, elements, properties) {
    this.#model = model;
    const originalPop = model.pop;
    this.#originalPop = originalPop;
    model.pop = function() {
      const popped = originalPop.apply(this, arguments);
      pop(model, elements, properties);
      return popped;
    };
  }
  unbind() {
    this.#model.pop = this.#originalPop;
  }
};
function pop(model, elements, properties) {
  const property = properties.pop();
  if (property) {
    property.removeBinding();
  }
  for (let i = 0; i < elements.length; i++) {
    elements[i].removeLast();
  }
  model.subscribableLength = model.length;
  model.indexOf();
}
var Pop_default = Pop;

// src/array/method/Shift.js
var Shift = class {
  #model;
  #originalShift;
  constructor(model, elements, properties) {
    this.#model = model;
    const originalShift = model.shift;
    this.#originalShift = originalShift;
    model.shift = function() {
      const shifted = originalShift.apply(this, arguments);
      shift(model, elements, properties);
      return shifted;
    };
  }
  unbind() {
    this.#model.shift = this.#originalShift;
  }
};
function shift(model, elements, properties) {
  const property = properties.shift();
  if (property) {
    property.removeBinding();
  }
  for (let i = 0; i < elements.length; i++) {
    elements[i].removeFirst();
  }
  model.subscribableLength = model.length;
  model.indexOf();
}
var Shift_default = Shift;

// src/array/method/Unshift.js
var Unshift = class {
  #model;
  #originalUnshift;
  constructor(model, elements, properties, propertyType) {
    this.#model = model;
    const originalUnshift = model.unshift;
    this.#originalUnshift = originalUnshift;
    model.unshift = function() {
      originalUnshift.apply(this, arguments);
      for (let i = arguments.length - 1; i >= 0; i--) {
        const property = new TransientProperty_default(arguments[i], propertyType);
        unshift(model, elements, properties, property);
      }
      model.subscribableLength = model.length;
      model.indexOf();
    };
  }
  unbind() {
    this.#model.unshift = this.#originalUnshift;
  }
};
function unshift(model, elements, properties, property) {
  properties.unshift(property);
  for (let j = 0; j < elements.length; j++) {
    const element = elements[j];
    const child = element.prepend();
    property.applyBinding(child, model);
  }
}
var Unshift_default = Unshift;

// src/array/method/Reverse.js
var Reverse = class {
  #model;
  #originalReverse;
  constructor(model, elements, properties) {
    this.#model = model;
    const originalReverse = model.reverse;
    this.#originalReverse = originalReverse;
    model.reverse = function() {
      originalReverse.apply(this, arguments);
      reverse(elements, properties);
      model.indexOf();
    };
  }
  unbind() {
    this.#model.reverse = this.#originalReverse;
  }
};
function reverse(elements, properties) {
  for (let i = 0; i < elements.length; i++) {
    const element = elements[i];
    const children = element.removeChildren();
    element.appendChildren(children.reverse());
  }
  properties.reverse();
}
var Reverse_default = Reverse;

// src/array/method/Sort.js
var Sort = class {
  #model;
  #originalSort;
  constructor(model, elements, properties) {
    this.#model = model;
    this.#originalSort = model.sort;
    model.sort = function(comparison) {
      if (comparison) {
        sort(model, elements, properties, comparison);
      } else {
        sort(model, elements, properties, defaultComparison);
      }
      model.indexOf();
    };
  }
  unbind() {
    this.#model.sort = this.#originalSort;
  }
};
function defaultComparison(a, b) {
  if (a > b) {
    return 1;
  } else if (b > a) {
    return -1;
  } else {
    return 0;
  }
}
function sort(model, elements, properties, comparison) {
  const modelChildrenProperties = getModelChildrenProperties(model, elements, properties);
  modelChildrenProperties.sort(function(a, b) {
    return comparison(a.model, b.model);
  });
  replaceSortedObjects(model, elements, properties, modelChildrenProperties);
}
function getModelChildrenProperties(model, elements, properties) {
  const allChildren = getAllChildren(elements);
  const modelChildrenProperties = [];
  for (let i = 0; i < model.length; i++) {
    modelChildrenProperties.push({
      model: model[i],
      property: properties[i],
      children: allChildren[i]
    });
  }
  return modelChildrenProperties;
}
function getAllChildren(elements) {
  const allChildren = [];
  for (let i = 0; i < elements.length; i++) {
    const children = elements[i].removeChildren();
    for (let j = 0; j < children.length; j++) {
      if (!allChildren[j]) {
        allChildren[j] = [];
      }
      allChildren[j][i] = children[j];
    }
  }
  return allChildren;
}
function replaceSortedObjects(model, elements, properties, modelChildrenProperties) {
  for (let i = 0; i < model.length; i++) {
    model[i] = modelChildrenProperties[i].model;
    properties[i] = modelChildrenProperties[i].property;
    for (let j = 0; j < elements.length; j++) {
      elements[j].appendChild(modelChildrenProperties[i].children[j]);
    }
  }
}
var Sort_default = Sort;

// src/array/method/Splice.js
var Splice = class {
  #model;
  #originalSplice;
  constructor(model, elements, properties, propertyType) {
    this.#model = model;
    const originalSplice = model.splice;
    this.#originalSplice = originalSplice;
    model.splice = function(start, deleteCount) {
      start = normaliseStart(model.length, start);
      const newObjects = [].slice.call(arguments, 2);
      if (arguments.length === 1) {
        deleteCount = model.length - start;
      }
      removeObjects(model, elements, properties, start, deleteCount);
      insertObjects(model, elements, properties, propertyType, start, newObjects);
      const spliced = originalSplice.apply(this, arguments);
      model.subscribableLength = model.length;
      model.indexOf();
      return spliced;
    };
  }
  unbind() {
    this.#model.splice = this.#originalSplice;
  }
};
function normaliseStart(length, start) {
  if (start < 0) {
    start = length + start;
  }
  start = Math.min(length, start);
  start = Math.max(0, start);
  return start;
}
function removeObjects(model, elements, properties, start, deleteCount) {
  const removedEnd = Math.min(start + deleteCount, properties.length);
  for (let i = start; i < removedEnd; i++) {
    properties[i].removeBinding();
  }
  for (let i = 0; i < elements.length; i++) {
    const element = elements[i];
    const end = Math.min(start + deleteCount, model.length) - 1;
    for (let j = end; j >= start; j--) {
      element.removeAtIndex(j);
    }
  }
  properties.splice(start, deleteCount);
}
function insertObjects(model, elements, properties, propertyType, start, newObjects) {
  for (let i = newObjects.length - 1; i >= 0; i--) {
    const property = new TransientProperty_default(newObjects[i], propertyType);
    properties.splice(start, 0, property);
    for (let j = 0; j < elements.length; j++) {
      const element = elements[j];
      const child = element.insertAtIndex(start);
      property.applyBinding(child, model);
    }
  }
}
var Splice_default = Splice;

// src/array/ArrayBinding.js
var ArrayBinding = class {
  #properties;
  #model;
  #propertyType;
  #boundElements;
  #methods;
  constructor(model, propertyType) {
    this.#properties = new Array(model.length);
    this.#model = model;
    this.#propertyType = propertyType;
    this.#boundElements = new Elements_default();
    this.#methods = [];
    for (let i = 0; i < model.length; i++) {
      this.#properties[i] = new TransientProperty_default(model[i], propertyType);
    }
    this.#createSubscribableLength();
    this.#createIndexOf();
  }
  #createSubscribableLength() {
    const model = this.#model;
    if (typeof model.subscribableLength !== "undefined") {
      return;
    }
    const length = new Datum_default(model.length);
    Object.defineProperty(model, "subscribableLength", {
      get: function() {
        return length();
      },
      set: function(value) {
        length(value);
      }
    });
  }
  #createIndexOf() {
    const model = this.#model;
    const flag2 = new Datum_default();
    const original = model.indexOf;
    model.indexOf = function() {
      if (arguments.length) {
        flag2();
      } else {
        flag2(true);
      }
      return original.apply(model, arguments);
    };
  }
  applyBinding(element, parentModel, name) {
    const removed = this.#boundElements.removeOld();
    this.#resetElements(removed);
    if (!this.#methods.length) {
      this.#methods = this.#createArrayMethods();
    }
    if (element.get()) {
      this.#bindElements(element, parentModel, name);
    }
  }
  #createArrayMethods() {
    const elements = this.#boundElements.get();
    return [
      new Push_default(this.#model, elements, this.#properties, this.#propertyType),
      new Pop_default(this.#model, elements, this.#properties),
      new Shift_default(this.#model, elements, this.#properties),
      new Unshift_default(this.#model, elements, this.#properties, this.#propertyType),
      new Reverse_default(this.#model, elements, this.#properties),
      new Sort_default(this.#model, elements, this.#properties),
      new Splice_default(this.#model, elements, this.#properties, this.#propertyType)
    ];
  }
  #bindElements(element, parentModel, name) {
    if (!this.#boundElements.contains(element)) {
      this.#boundElements.add(element.toArrayElement(this.#model.length));
    }
    const arrayElement = this.#boundElements.getElementEqualTo(element);
    const value = parentModel[name];
    for (let i = 0; i < this.#properties.length; i++) {
      this.#properties[i].applyBinding(arrayElement.getChildAtIndex(i), value);
    }
  }
  removeBinding() {
    for (let i = 0; i < this.#methods.length; i++) {
      this.#methods[i].unbind();
    }
    this.#methods = [];
    const elements = this.#boundElements.empty();
    this.#resetElements(elements);
  }
  #resetElements(elements) {
    for (let i = 0; i < elements.length; i++) {
      elements[i].reset();
    }
  }
};
var ArrayBinding_default = ArrayBinding;

// src/property/PropertyType.js
var PropertyType = class {
  #createViewModelCallback;
  constructor(createViewModel) {
    this.#createViewModelCallback = createViewModel;
  }
  injectProperty(property, model, key) {
    const datum = new Datum_default(property);
    Object.defineProperty(model, key, {
      get: function() {
        return datum();
      },
      set: function(value) {
        datum(value);
      }
    });
  }
  createViewModel(model) {
    return this.#createViewModelCallback(model);
  }
  createObjectBinding(scope) {
    return new ObjectBinding_default(scope);
  }
  createArrayBinding(model) {
    return new ArrayBinding_default(model, this);
  }
};
var PropertyType_default = PropertyType;

// src/element/NullDOMElement.js
var NullDOMElement = class _NullDOMElement {
  isInScope() {
    return true;
  }
  removedFromDocument() {
    return true;
  }
  getMatchingElements() {
    return [];
  }
  createRebinder() {
  }
  rebind() {
  }
  callBindingCallback() {
  }
  equals(other) {
    return other instanceof _NullDOMElement;
  }
  hasEqual() {
    return false;
  }
  get() {
    return null;
  }
};
var NullDOMElement_default = NullDOMElement;

// src/object/ViewModel.js
var ViewModel = class _ViewModel {
  #model;
  #boundElements;
  #transientProperties;
  #permanentProperties;
  constructor(model) {
    this.#model = model;
    this.#boundElements = new Elements_default();
    this.#transientProperties = {};
    this.#permanentProperties = {};
    new Serialisable_default(model);
  }
  applyBinding(element) {
    this.#boundElements.removeOld();
    this.#unbindOldProperties();
    if (!this.#boundElements.contains(element)) {
      this.#boundElements.add(element);
      this.#createRebinder(element);
      element.callBindingCallback(this.#model);
    }
    this.#createPermanentProperties(element);
    this.#createTransientProperties();
    this.#bindProperties(element);
  }
  #createRebinder(element) {
    element.createRebinder(() => this.applyBinding(element));
  }
  #unbindOldProperties() {
    for (const key in this.#transientProperties) {
      if (!this.#model[key]) {
        this.#transientProperties[key].removeBinding();
        delete this.#transientProperties[key];
      }
    }
  }
  #createPermanentProperties(element) {
    for (const key in this.#model) {
      if (!this.#permanentProperties[key] || !this.#permanentProperties[key].hasScope(element)) {
        this.#permanentProperties[key] = new PermanentProperty_default(
          this.#model[key],
          this.#createPropertyType(),
          element
        );
      }
    }
  }
  #createTransientProperties() {
    for (const key in this.#model) {
      if (this.#isNew(key)) {
        if (this.#transientProperties[key]) {
          this.#transientProperties[key].removeBinding();
        }
        this.#transientProperties[key] = new TransientProperty_default(this.#model[key], this.#createPropertyType());
      }
    }
  }
  #isNew(key) {
    const property = this.#transientProperties[key];
    return !property || property.isOlderThan(this.#model[key]);
  }
  #createPropertyType() {
    return new PropertyType_default(function(model) {
      return new _ViewModel(model);
    });
  }
  #bindProperties(scope) {
    for (const key in this.#permanentProperties) {
      const elements = this.#getElements(scope, key);
      for (let i = 0; i < elements.length; i++) {
        const element = elements[i];
        this.#permanentProperties[key].applyBinding(element, this.#model, key);
        this.#transientProperties[key].applyBinding(element, this.#model, key);
      }
    }
  }
  #getElements(scope, name) {
    const elements = scope.getMatchingElements(name);
    return elements.length ? elements : [new NullDOMElement_default()];
  }
  removeBinding() {
    for (const key in this.#permanentProperties) {
      this.#permanentProperties[key].removeBinding();
      this.#transientProperties[key].removeBinding();
    }
  }
};
var ViewModel_default = ViewModel;

// src/root/DOMWatcher.js
var DOMWatcher = class {
  #observer;
  constructor(scope) {
    this.#observer = new MutationObserver((mutations) => this.#callback(mutations));
    this.#observer.observe(scope, { childList: true, subtree: true });
  }
  #callback(mutations) {
    for (let i = 0; i < mutations.length; i++) {
      const mutation = mutations[i];
      const notTextMutation = mutation.target.children.length;
      if (notTextMutation) {
        const element = mutation.target;
        this.#rebindElement(element);
      }
    }
  }
  #rebindElement(element) {
    if (element && element.__DATUM__REBIND) {
      element.__DATUM__REBIND();
    } else if (element) {
      this.#rebindElement(element.parentElement);
    }
  }
  disconnect() {
    this.#observer.disconnect();
  }
};
var DOMWatcher_default = DOMWatcher;

// src/object/ObjectElement.js
var ObjectElement = class {
  #element;
  #children;
  constructor(element) {
    this.#element = element;
    this.#children = [].slice.call(element.childNodes);
  }
  removeChildren() {
    const children = this.#element.childNodes;
    for (let i = children.length - 1; i >= 0; i--) {
      this.#element.removeChild(children[i]);
    }
  }
  replaceChildren() {
    for (let i = 0; i < this.#children.length; i++) {
      this.#element.appendChild(this.#children[i]);
    }
  }
  removedFromDocument() {
    return !document.contains(this.#element);
  }
  equals(other) {
    return other.hasEqual(this.#element);
  }
  hasEqual(otherElement) {
    return this.#element === otherElement;
  }
};
var ObjectElement_default = ObjectElement;

// src/array/ArrayItemElement.js
var ArrayItemElement = class {
  #element;
  #index;
  constructor(element) {
    this.#element = element;
    this.#index = 0;
  }
  clone() {
    const clone = this.#element.cloneNode(true);
    this.#number(clone, this.#index++);
    return clone;
  }
  #number(element, index) {
    if (element.id) {
      element.id = element.id + "_" + index;
    }
    if (element.hasAttribute("name")) {
      const name = element.getAttribute("name") + "_" + index;
      element.setAttribute("name", name);
    }
    for (let i = 0; i < element.children.length; i++) {
      this.#number(element.children[i], index);
    }
  }
  get() {
    return this.#element;
  }
};
var ArrayItemElement_default = ArrayItemElement;

// src/array/ArrayElement.js
var ArrayElement = class {
  #domElement;
  #element;
  #children;
  #child;
  constructor(domElement, initialLength) {
    domElement.createRebinder(function() {
    });
    this.#domElement = domElement;
    this.#element = domElement.get();
    this.#children = new Array(initialLength);
    this.#createChildElements(initialLength);
  }
  #createChildElements(initialLength) {
    const childCount = this.#element.children.length;
    if (childCount == 1) {
      const childElement = this.#element.children[0];
      this.#element.removeChild(childElement);
      this.#child = new ArrayItemElement_default(childElement);
      for (let i = 0; i < initialLength; i++) {
        const child = this.#child.clone();
        this.#children[i] = child;
        this.#element.appendChild(child);
      }
    } else if (childCount && childCount == initialLength) {
      this.#child = new ArrayItemElement_default(this.#element.children[0]);
      for (let j = 0; j < initialLength; j++) {
        this.#children[j] = this.#child.clone();
        this.#element.children[j].__DATUM__REBIND = function() {
        };
      }
    } else {
      const message = "Cannot bind array of length " + initialLength + " to " + childCount + " elements.";
      throw new Error(message);
    }
  }
  append() {
    const child = this.#child.clone();
    this.#children.push(child);
    this.#element.appendChild(child);
    return this.#domElement.createElement(child);
  }
  prepend() {
    const child = this.#child.clone();
    this.#children.unshift(child);
    this.#element.insertBefore(child, this.#element.firstChild);
    return this.#domElement.createElement(child);
  }
  insertAtIndex(index) {
    const child = this.#child.clone();
    this.#element.insertBefore(child, this.#children[index]);
    this.#children.splice(index, 0, child);
    return this.#domElement.createElement(child);
  }
  removeFirst() {
    if (this.#element.firstElementChild) {
      this.#children.shift();
      this.#element.removeChild(this.#element.firstElementChild);
    }
  }
  removeLast() {
    if (this.#element.lastElementChild) {
      this.#children.pop();
      this.#element.removeChild(this.#element.lastElementChild);
    }
  }
  removeAtIndex(index) {
    const removed = this.#children.splice(index, 1);
    this.#element.removeChild(removed[0]);
  }
  removeChildren() {
    const children = this.#children;
    this.#children = [];
    while (this.#element.lastChild) {
      this.#element.removeChild(this.#element.lastChild);
    }
    return children;
  }
  appendChildren(children) {
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      this.#children.push(child);
      this.#element.appendChild(child);
    }
  }
  appendChild(child) {
    this.#children.push(child);
    this.#element.appendChild(child);
  }
  reset() {
    this.#children = [];
    while (this.#element.lastChild) {
      this.#element.removeChild(this.#element.lastChild);
    }
    this.#element.appendChild(this.#child.get());
  }
  getChildAtIndex(i) {
    return this.#domElement.createElement(this.#children[i]);
  }
  removedFromDocument() {
    return this.#domElement.removedFromDocument();
  }
  equals(other) {
    return other.hasEqual(this.#element);
  }
  hasEqual(otherElement) {
    return this.#element === otherElement;
  }
  get() {
    return this.#domElement;
  }
};
var ArrayElement_default = ArrayElement;

// src/element/DOMElement.js
var DOMElement = class _DOMElement {
  #element;
  constructor(element) {
    this.#element = element;
  }
  isInScope(scope) {
    return isInScope(this.#element, scope);
  }
  removedFromDocument() {
    return !document.body.contains(this.#element);
  }
  getMatchingElements(key) {
    const elements = this.#element.querySelectorAll("[data-bind=" + key + "]");
    const elementsArray = [];
    for (let i = 0; i < elements.length; i++) {
      const newElement = new _DOMElement(elements[i]);
      if (newElement.isInScope(this.#element)) {
        elementsArray.push(newElement);
      }
    }
    if (this.#element.dataset.bind === key) {
      elementsArray.push(new _DOMElement(this.#element));
    }
    return elementsArray;
  }
  createRebinder(rebinder) {
    this.#element.__DATUM__REBIND = rebinder;
  }
  rebind() {
    this.#element.__DATUM__REBIND();
  }
  callBindingCallback(model) {
    if (model.onBind) {
      model.onBind(this.#element);
    }
  }
  equals(other) {
    return other.hasEqual(this.#element);
  }
  hasEqual(otherElement) {
    return this.#element === otherElement;
  }
  toObjectElement() {
    return new ObjectElement_default(this.#element);
  }
  toArrayElement(initialLength) {
    return new ArrayElement_default(this, initialLength);
  }
  get() {
    return this.#element;
  }
  createElement(element) {
    return new _DOMElement(element);
  }
};
function isInScope(element, scope) {
  const currentElement = element.parentElement;
  if (!currentElement) {
    return false;
  } else if (currentElement === scope) {
    return true;
  } else if (currentElement.__DATUM__REBIND) {
    return false;
  } else {
    return isInScope(currentElement, scope);
  }
}
var DOMElement_default = DOMElement;

// src/root/BindingRoot.js
var flag = false;
function BindingRoot(model) {
  if (typeof model !== "object") {
    throw new Error("The binding root must be an object.");
  }
  if (model instanceof Array) {
    throw new Error("The binding root cannot be an array.");
  }
  if (flag) {
    throw new Error(
      "The binding root is unique and cannot be instantiated multiple times."
    );
  }
  flag = true;
  const rootViewModel = new ViewModel_default(model);
  rootViewModel.applyBinding(new DOMElement_default(document.body));
  const domWatcher = new DOMWatcher_default(document.body);
  function disconnect() {
    rootViewModel.removeBinding();
    domWatcher.disconnect();
    flag = false;
  }
  return {
    disconnect
  };
}
var BindingRoot_default = BindingRoot;
export {
  Binding_default as Binding,
  BindingRoot_default as BindingRoot,
  Classes_default as Classes,
  Click_default as Click,
  Datum_default as Datum,
  Destroy_default as Destroy,
  Events_default as Events,
  Init_default as Init,
  Text_default as Text,
  Update_default as Update,
  Value_default as Value,
  Visible_default as Visible
};
