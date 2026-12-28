
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.stream.*;

import javax.lang.model.element.*;
import javax.tools.*;

import com.sun.source.tree.*;
import com.sun.source.util.*;
import com.sun.tools.javac.code.*;
import com.sun.tools.javac.code.Symbol.*;
import com.sun.tools.javac.tree.*;
import com.sun.tools.javac.tree.JCTree.*;

/**************************************************************************************************************
 * One-time bootstrap tool: converts the Java sources of the CFWQuery language to JavaScript modules.
 *
 * It uses the syntax tree and the type information of the Java compiler, and only replaces the parts of the
 * source which differ between the languages. Comments, layout, names, query strings and assertions are taken
 * over from the Java file as they are.
 *
 * The result was the starting point of this project and has been revised by hand afterwards. It is kept as a
 * record of how the port was made. Do not run it over the current sources, it would overwrite manual work.
 *
 * Usage: java [--add-exports ...] Java2JS.java <classpath> <mappingFile> <outputDir>
 *   mappingFile: lines of "javaFile|outputFile" and "class|fqcn|moduleFile|jsName"
 *
 * @license MIT-License
 **************************************************************************************************************/
public class Java2JS {

	static Trees trees;
	static javax.lang.model.util.Types types;
	static javax.lang.model.util.Elements elements;

	// fqcn (with dots) to { module, jsName }
	static Map<String, String[]> classMap = new HashMap<>();
	static TreeMap<String, TreeSet<String>> external = new TreeMap<>();
	static TreeMap<String, TreeSet<String>> warnings = new TreeMap<>();
	static TreeSet<String> overloadInfo = new TreeSet<>();
	static Path outDir;

	static final Map<String, String> RESERVED = Map.ofEntries(
			  Map.entry("function", "func"), Map.entry("in", "inValue"), Map.entry("var", "variable")
			, Map.entry("delete", "doDelete"), Map.entry("export", "doExport"), Map.entry("with", "withValue")
			, Map.entry("let", "letValue"), Map.entry("typeof", "typeOf"), Map.entry("arguments", "args")
			, Map.entry("eval", "evaluated"), Map.entry("yield", "yieldValue"), Map.entry("debugger", "debug")
			, Map.entry("await", "awaitValue"), Map.entry("undefined", "undefinedValue")
		);

	static final Set<String> FUNCTIONAL = Set.of("java.lang.Runnable", "java.util.Comparator"
			, "java.util.function.Consumer", "java.util.function.Function", "java.util.function.BiFunction"
			, "java.util.function.Supplier", "java.util.function.Predicate", "java.util.function.BiConsumer"
			, "java.util.concurrent.Callable");

	public static void main(String[] args) throws Exception {
		// the compiler API does not expand wildcards
		StringBuilder cp = new StringBuilder();
		for (String p : args[0].split(";")) {
			if (!p.endsWith("/*")) { cp.append(p).append(File.pathSeparator); continue; }
			for (File jar : new File(p.substring(0, p.length() - 2)).listFiles((d, n) -> n.endsWith(".jar") && !n.startsWith("cfw-")))
				cp.append(jar.getPath()).append(File.pathSeparator);
		}
		String classpath = cp.toString();
		List<String> lines = Files.readAllLines(Path.of(args[1]));
		outDir = Path.of(args[2]);

		LinkedHashMap<String, String> files = new LinkedHashMap<>();
		for (String line : lines) {
			if (line.isBlank() || line.startsWith("#")) continue;
			String[] p = line.split("\\|");
			if (p[0].equals("class")) classMap.put(p[1], new String[] { p[2], p[3] });
			else files.put(new File(p[0]).getCanonicalPath(), p[1]);
		}

		JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
		StandardJavaFileManager fm = compiler.getStandardFileManager(null, null, StandardCharsets.UTF_8);
		DiagnosticCollector<JavaFileObject> diag = new DiagnosticCollector<>();
		JavacTask task = (JavacTask) compiler.getTask(null, fm, diag
				, List.of("-classpath", classpath, "-proc:none", "-Xlint:none"), null
				, fm.getJavaFileObjectsFromStrings(files.keySet()));
		trees = Trees.instance(task);
		null_task = task;
		types = task.getTypes();
		elements = task.getElements();
		List<CompilationUnitTree> units = new ArrayList<>();
		task.parse().forEach(units::add);
		task.analyze();
		for (Diagnostic<?> d : diag.getDiagnostics())
			if (d.getKind() == Diagnostic.Kind.ERROR) System.err.println("JAVAC " + d);

		// register all classes which are converted
		for (CompilationUnitTree cu : units) {
			String out = files.get(new File(cu.getSourceFile().toUri()).getCanonicalPath());
			new com.sun.source.util.TreeScanner<Void, Void>() {
				@Override public Void visitClass(ClassTree t, Void v) {
					ClassSymbol s = ((JCClassDecl) t).sym;
					if (s != null && !s.isAnonymous()) {
						classMap.putIfAbsent(s.getQualifiedName().toString(), new String[] { out, s.getSimpleName().toString() });
					}
					return super.visitClass(t, v);
				}
			}.scan(cu, null);
		}

		for (CompilationUnitTree cu : units) {
			String out = files.get(new File(cu.getSourceFile().toUri()).getCanonicalPath());
			try {
				new Unit((JCCompilationUnit) cu, out).convert();
			} catch (Throwable e) {
				System.err.println("FAILED " + out);
				e.printStackTrace();
			}
		}

		StringBuilder rep = new StringBuilder("### EXTERNAL\n");
		external.forEach((k, v) -> rep.append(k).append(": ").append(String.join(", ", v)).append("\n"));
		rep.append("### OVERLOADS\n").append(String.join("\n", overloadInfo)).append("\n### WARNINGS\n");
		warnings.forEach((k, v) -> rep.append(k).append("\n\t").append(String.join("\n\t", v)).append("\n"));
		Files.writeString(outDir.resolve("_report.txt"), rep.toString());
		System.out.println("units: " + units.size() + ", warnings: " + warnings.values().stream().mapToInt(Set::size).sum());
	}

	/** Returns the method name used in JS, overloads get the parameter types as a suffix. */
	static String methodName(MethodSymbol m) {
		String name = m.getSimpleName().toString();
		ClassSymbol owner = (ClassSymbol) m.owner;
		if (!classMap.containsKey(owner.getQualifiedName().toString()) || isRuntime(owner)) return name;
		// find topmost overridden method that belongs to a converted class
		MethodSymbol top = m;
		for (Type t = owner.type; t != null && t.tsym instanceof ClassSymbol; t = ((ClassSymbol) t.tsym).getSuperclass()) {
			ClassSymbol c = (ClassSymbol) t.tsym;
			if (!classMap.containsKey(c.getQualifiedName().toString())) break;
			for (Symbol s : c.members().getSymbolsByName(m.name))
				if (s instanceof MethodSymbol && (s == m || m.overrides(s, owner, (com.sun.tools.javac.code.Types) typesImpl(), false))) top = (MethodSymbol) s;
			if (!(c.getSuperclass() instanceof Type.ClassType)) break;
		}
		ClassSymbol c = (ClassSymbol) top.owner;
		List<MethodSymbol> same = new ArrayList<>();
		for (Symbol s : c.members().getSymbolsByName(m.name))
			if (s instanceof MethodSymbol && (s.flags() & Flags.SYNTHETIC) == 0) same.add((MethodSymbol) s);
		if (same.size() < 2) return name;
		Collections.reverse(same); // symbols are returned in reverse order of their declaration
		boolean differentArity = same.stream().map(s -> s.params().size()).distinct().count() == same.size();
		String sig = top.params().stream().map(p -> simple(p.type)).collect(Collectors.joining(", "));
		String result = same.get(0) == top ? name : name + "__" + top.params().stream().map(p -> simple(p.type).replaceAll("[^A-Za-z]", "")).collect(Collectors.joining("_"));
		overloadInfo.add(c.getSimpleName() + "." + name + "(" + sig + ") -> " + result + (differentArity ? " [arity]" : " [types]"));
		return result;
	}

	static Object typesImpl() {
		return com.sun.tools.javac.code.Types.instance(((com.sun.tools.javac.api.BasicJavacTask) null_task).getContext());
	}
	static JavacTask null_task;

	static String simple(Type t) {
		String s = types.erasure(t).toString();
		return s.substring(s.lastIndexOf('.') + 1);
	}

	static boolean isRuntime(ClassSymbol c) {
		String[] m = classMap.get(c.getQualifiedName().toString());
		return m == null || m[0].contains("test/support") || m[0].startsWith("src/runtime/") && !m[0].startsWith("src/runtime/ported/");
	}

	/***********************************************************************************************
	 * Converts a single file.
	 ***********************************************************************************************/
	static class Unit {
		final JCCompilationUnit cu;
		final String out;
		final String src;
		final EndPosTable ends;
		final TreeMap<String, TreeSet<String>> imports = new TreeMap<>();
		final Deque<ClassSymbol> classStack = new ArrayDeque<>();
		final Stack<Type> returnTypes = new Stack<>();

		Unit(JCCompilationUnit cu, String out) throws Exception {
			this.cu = cu;
			this.out = out;
			this.src = cu.getSourceFile().getCharContent(true).toString();
			this.ends = cu.endPositions;
		}

		int start(Tree t) { return TreeInfo.getStartPos((JCTree) t); }
		int end(Tree t) { return TreeInfo.getEndPos((JCTree) t, ends); }
		String raw(Tree t) { return src.substring(start(t), end(t)); }

		void warn(String msg, Tree t) {
			warnings.computeIfAbsent(out, k -> new TreeSet<>()).add(cu.getLineMap().getLineNumber(start(t)) + ": " + msg);
		}

		void convert() throws Exception {
			StringBuilder body = new StringBuilder();
			int last = -1;
			// keep comments between the imports and the class
			for (JCTree def : cu.defs) {
				if (def instanceof JCClassDecl) {
					String gap = src.substring(last < 0 ? 0 : last, start(def));
					if (last < 0) { gap = gap.replaceFirst("(?s)^.*?;", ""); }
					body.append(gap.strip()).append("\n");
					body.append(genClass((JCClassDecl) def, true)).append("\n\n");
				}
				last = end(def);
			}
			StringBuilder head = new StringBuilder();
			Path self = Path.of(out);
			if (out.startsWith("test/")) {
				// tests run against the built single file, the support module exposes its classes
				TreeSet<String> all = new TreeSet<>(), support = new TreeSet<>();
				imports.forEach((module, names) -> { if (module.startsWith("test/support")) support.addAll(names); else if (!module.equals(out)) all.addAll(names); });
				support.add("registerTests");
				head.append("import { ").append(String.join(", ", all)).append(" } from \"../support/cfwquery.js\";\n");
				head.append("import { ").append(String.join(", ", support)).append(" } from \"../support/JUnit.js\";\n");
				imports.clear();
				for (JCTree def : cu.defs) {
					if (!(def instanceof JCClassDecl)) continue;
					Map<String, List<String>> kinds = new LinkedHashMap<>();
					for (String k : List.of("BeforeAll", "AfterAll", "Test")) kinds.put(k, new ArrayList<>());
					for (JCTree m : ((JCClassDecl) def).defs)
						if (m instanceof JCMethodDecl)
							for (JCAnnotation a : ((JCMethodDecl) m).mods.annotations)
								if (kinds.containsKey(a.annotationType.toString())) kinds.get(a.annotationType.toString()).add("\"" + ((JCMethodDecl) m).name + "\"");
					body.append("registerTests(").append(((JCClassDecl) def).name).append(", {\n\tbeforeAll: [").append(String.join(", ", kinds.get("BeforeAll"))).append("]\n\t, afterAll: [")
						.append(String.join(", ", kinds.get("AfterAll"))).append("]\n\t, tests: [\n\t\t").append(String.join("\n\t\t, ", kinds.get("Test"))).append("\n\t]\n});\n");
				}
			}
			imports.forEach((module, names) -> {
				if (module.equals(out)) return;
				String rel = (self.getParent() == null ? Path.of("") : self.getParent()).relativize(Path.of(module)).toString().replace('\\', '/');
				if (!rel.startsWith(".")) rel = "./" + rel;
				head.append("import { ").append(String.join(", ", names)).append(" } from \"").append(rel).append("\";\n");
			});
			Path target = outDir.resolve(out);
			Files.createDirectories(target.getParent());
			String text = (head + "\n" + body).replace("\r\n", "\n");
			text = text.replaceAll("[ \t]+\n", "\n").replaceAll("\n{4,}", "\n\n\n");
			Files.writeString(target, text.strip() + "\n");
		}

		//-----------------------------------------------------------------------------
		// Names and imports
		//-----------------------------------------------------------------------------
		String classRef(ClassSymbol c, Tree at) {
			String fq = c.getQualifiedName().toString();
			String base = "com.xresch.cfw._main.CFW";
			if (fq.equals(base) || fq.startsWith(base + ".")) {
				importName(classMap.getOrDefault(base, new String[] { "src/runtime/cfw/CFW.js", "CFW" }));
				return fq.substring(base.length() - 3);
			}
			if (fq.equals("java.lang.Math")) return "Math";
			if (fq.equals("java.lang.Object")) return "Object";
			if (fq.startsWith("com.xresch.xrutils.base.XR.")) { importName(classMap.get("com.xresch.xrutils.base.XR")); return "CFW." + c.getSimpleName(); }
			String[] m = classMap.get(fq);
			if (m == null) {
				m = new String[] { "src/runtime/UNRESOLVED.js", c.getSimpleName().toString() };
				classMap.put(fq, m);
				external.computeIfAbsent("UNRESOLVED CLASS", k -> new TreeSet<>()).add(fq);
			}
			importName(m);
			return m[1];
		}

		void importName(String[] m) { imports.computeIfAbsent(m[0], k -> new TreeSet<>()).add(m[1]); }

		String helper(String name) {
			importName(new String[] { "src/runtime/java/JavaUtils.js", "JavaUtils" });
			return "JavaUtils." + name;
		}

		String local(String n) { return RESERVED.getOrDefault(n, n); }

		/** Fields sharing a name with a method would hide it in JS, these get an underscore. */
		String fieldName(VarSymbol v) {
			String n = v.getSimpleName().toString();
			if (v.owner instanceof ClassSymbol) {
				for (Type t = v.owner.type; t != null && t.tsym instanceof ClassSymbol; t = ((ClassSymbol) t.tsym).getSuperclass()) {
					ClassSymbol c = (ClassSymbol) t.tsym;
					if (!classMap.containsKey(c.getQualifiedName().toString())) break;
					for (Symbol s : c.members().getSymbolsByName(v.name)) if (s instanceof MethodSymbol) return "_" + n;
					if (!(c.getSuperclass() instanceof Type.ClassType)) break;
				}
			}
			return n;
		}

		//-----------------------------------------------------------------------------
		// Types
		//-----------------------------------------------------------------------------
		boolean is(Type t, String fqcn) { return t != null && t.tsym != null && t.tsym.getQualifiedName().toString().equals(fqcn); }
		boolean isString(Type t) { return is(t, "java.lang.String"); }
		boolean isFloating(Type t) {
			return t != null && (t.hasTag(TypeTag.DOUBLE) || t.hasTag(TypeTag.FLOAT) || is(t, "java.lang.Double") || is(t, "java.lang.Float"));
		}
		boolean isIntegral(Type t) {
			return t != null && (t.hasTag(TypeTag.INT) || t.hasTag(TypeTag.LONG) || t.hasTag(TypeTag.SHORT) || t.hasTag(TypeTag.BYTE)
				|| is(t, "java.lang.Integer") || is(t, "java.lang.Long") || is(t, "java.lang.Short") || is(t, "java.lang.Byte"));
		}
		boolean isChar(Type t) { return t != null && (t.hasTag(TypeTag.CHAR) || is(t, "java.lang.Character")); }
		boolean isBoxedOrNumber(Type t) {
			return isFloating(t) || isIntegral(t) || is(t, "java.lang.Number") || is(t, "java.lang.Boolean") || isChar(t);
		}
		boolean isFunctional(Type t) {
			if (t == null || t.tsym == null) return false;
			if (FUNCTIONAL.contains(t.tsym.getQualifiedName().toString())) return true;
			return t.tsym.getAnnotation(FunctionalInterface.class) != null;
		}

		/** Boxing of floating point numbers to Number/Object must keep the information that it is a double. */
		String coerce(JCExpression e, Type target) {
			String text = gen(e);
			if (target == null || e.type == null) return text;
			if (isFloating(e.type) && (is(target, "java.lang.Number") || is(target, "java.lang.Object"))) {
				importName(new String[] { "src/runtime/java/JavaDouble.js", "JavaDouble" });
				return "JavaDouble.box(" + text + ")";
			}
			return text;
		}

		//-----------------------------------------------------------------------------
		// Generic: copy source, replace children
		//-----------------------------------------------------------------------------
		String gen(Tree t) {
			if (t == null) return "";
			if (t instanceof JCMethodInvocation) return genInvocation((JCMethodInvocation) t);
			if (t instanceof JCNewClass) return genNew((JCNewClass) t);
			if (t instanceof JCIdent) return genIdent((JCIdent) t);
			if (t instanceof JCFieldAccess) return genSelect((JCFieldAccess) t);
			if (t instanceof JCLiteral) return genLiteral((JCLiteral) t);
			if (t instanceof JCVariableDecl) return genVariable((JCVariableDecl) t);
			if (t instanceof JCTypeCast) return genCast((JCTypeCast) t);
			if (t instanceof JCInstanceOf) return genInstanceOf((JCInstanceOf) t);
			if (t instanceof JCBinary) return genBinary((JCBinary) t);
			if (t instanceof JCAssignOp) return genAssignOp((JCAssignOp) t);
			if (t instanceof JCAssign) return gen(((JCAssign) t).lhs) + between(((JCAssign) t).lhs, ((JCAssign) t).rhs) + coerce(((JCAssign) t).rhs, ((JCAssign) t).lhs.type);
			if (t instanceof JCReturn && ((JCReturn) t).expr != null) {
				JCReturn r = (JCReturn) t;
				String gap = src.substring(start(r) + 6, start(r.expr));
				String value = coerce(r.expr, (returnTypes.isEmpty() ? null : returnTypes.peek()));
				// a line break after return would end the statement in JavaScript
				if (gap.contains("\n")) return "return (" + gap + value + "\n)" + src.substring(end(r.expr), end(r));
				return "return" + gap + value + src.substring(end(r.expr), end(r));
			}
			if (t instanceof JCEnhancedForLoop) return genForEach((JCEnhancedForLoop) t);
			if (t instanceof JCTry) return genTry((JCTry) t);
			if (t instanceof JCNewArray) return genNewArray((JCNewArray) t);
			if (t instanceof JCLambda) return genLambda((JCLambda) t);
			if (t instanceof JCMemberReference) { warn("member reference " + raw(t), t); return raw(t); }
			if (t instanceof JCCase) return genCase((JCCase) t);
			if (t instanceof JCSwitchExpression) { warn("switch expression", t); }
			if (t instanceof JCSynchronized) { warn("synchronized", t); return gen(((JCSynchronized) t).body); }
			if (t instanceof JCUnary) {
				JCUnary u = (JCUnary) t;
				if (isChar(u.arg.type)) warn("unary on char " + raw(t), t);
				return children(t);
			}
			if (t instanceof JCClassDecl) { warn("local class", t); return genClass((JCClassDecl) t, false); }
			if (t instanceof JCForLoop) {
				return children(t);
			}
			return children(t);
		}

		String between(JCTree a, JCTree b) { return src.substring(end(a), start(b)); }

		String children(Tree t) {
			List<Tree> kids = new ArrayList<>();
			new com.sun.source.util.TreeScanner<Void, Void>() {
				boolean top = true;
				@Override public Void scan(Tree c, Void v) {
					if (c == null) return null;
					if (top) { top = false; c.accept(this, v); return null; }
					if (((JCTree) c).pos >= 0 && end(c) > start(c)) kids.add(c);
					return null;
				}
			}.scan(t, null);
			kids.sort(Comparator.comparingInt(this::start));
			StringBuilder b = new StringBuilder();
			int pos = start(t);
			for (Tree k : kids) {
				if (start(k) < pos) continue;
				b.append(src, pos, start(k)).append(gen(k));
				pos = end(k);
			}
			b.append(src, pos, end(t));
			return b.toString();
		}

		//-----------------------------------------------------------------------------
		// Classes
		//-----------------------------------------------------------------------------
		String genClass(JCClassDecl c, boolean export) {
			ClassSymbol sym = c.sym;
			boolean isEnum = (sym.flags() & Flags.ENUM) != 0;
			boolean isInterface = sym.isInterface();
			classStack.push(sym);

			StringBuilder nested = new StringBuilder();
			StringBuilder body = new StringBuilder();
			String jsName = classMap.containsKey(sym.getQualifiedName().toString()) ? classMap.get(sym.getQualifiedName().toString())[1] : sym.getSimpleName().toString();

			int open = src.indexOf('{', headerEnd(c));
			int pos = open + 1;
			List<JCTree> members = new ArrayList<>(c.defs.stream().filter(d -> !(d instanceof JCMethodDecl && (((JCMethodDecl) d).mods.flags & Flags.GENERATEDCONSTR) != 0)).collect(Collectors.toList()));
			members.sort(Comparator.comparingInt(this::start));
			int ordinal = 0;
			List<String> pendingEnum = new ArrayList<>();
			for (JCTree m : members) {
				int s = start(m);
				String gap = s > pos ? src.substring(pos, s) : "";
				if (m instanceof JCVariableDecl && isEnum && (((JCVariableDecl) m).mods.flags & Flags.ENUM) != 0) {
					JCVariableDecl v = (JCVariableDecl) m;
					JCNewClass init = (JCNewClass) v.init;
					String args = init.args.stream().map(this::gen).collect(Collectors.joining(", "));
					String clazz = jsName;
					if (init.def != null) {
						warn("enum constant with body " + v.name, v);
						clazz = "(" + anonymous(init.def, jsName) + ")";
					}
					gap = gap.replaceAll("[,;]", "");
					body.append(gap).append("static ").append(v.name).append(" = new ").append(clazz).append("(\"").append(v.name).append("\", ").append(ordinal++)
						.append(args.isEmpty() ? "" : ", " + args).append(");");
					pos = enumConstantEnd(v);
					continue;
				}
				if (m instanceof JCClassDecl) {
					// nested classes are moved in front of the class, together with their comment
					int cut = gap.lastIndexOf("/*");
					int cutLine = gap.lastIndexOf("//");
					String comment = "";
					if (cut >= 0 && gap.indexOf("*/", cut) >= 0 && gap.substring(gap.indexOf("*/", cut) + 2).isBlank()) { comment = gap.substring(cut); gap = gap.substring(0, cut); }
					else if (cutLine >= 0) { comment = gap.substring(gap.lastIndexOf('\n', cutLine) + 1); gap = gap.substring(0, gap.lastIndexOf('\n', cutLine) + 1); }
					JCClassDecl inner = (JCClassDecl) m;
					nested.append(dedent(comment.strip() + "\n" + genClass(inner, true))).append("\n\n");
					body.append(gap);
					pos = end(m);
					if (pos < src.length() && src.charAt(pos) == ';') pos++;
					continue;
				}
				if (isEnum) gap = gap.replaceFirst("^\\s*;", "");
				body.append(gap);
				if (m instanceof JCMethodDecl) body.append(genMethod((JCMethodDecl) m, isInterface, isEnum, jsName));
				else if (m instanceof JCVariableDecl) body.append(genField((JCVariableDecl) m));
				else if (m instanceof JCBlock) body.append(((JCBlock) m).isStatic() ? gen(((JCBlock) m)) : "/* INIT BLOCK */" + gen(m));
				else body.append(gen(m));
				pos = end(m);
			}
			String tail = src.substring(pos, end(c) - 1);
			if (isEnum) tail = tail.replaceFirst("^\\s*;", "");
			body.append(tail);
			classStack.pop();

			String ext = "";
			if (isEnum) { importName(new String[] { "src/runtime/java/JavaEnum.js", "JavaEnum" }); ext = " extends JavaEnum"; }
			else if (c.extending != null) ext = " extends " + classRef((ClassSymbol) c.extending.type.tsym, c);
			String impl = "";
			if (c.implementing != null && !c.implementing.isEmpty()) impl = " /* implements " + c.implementing.stream().map(this::raw).collect(Collectors.joining(", ")) + " */";
			return nested + (export ? "export " : "") + "class " + jsName + ext + impl + " {" + body + "}";
		}

		int enumConstantEnd(JCVariableDecl v) {
			int e = end(v);
			int s = start(v);
			return Math.max(e, s + v.name.length());
		}

		int headerEnd(JCClassDecl c) {
			int p = start(c);
			p = Math.max(p, end(c.mods) > 0 ? end(c.mods) : p);
			if (c.extending != null) p = Math.max(p, end(c.extending));
			for (JCTree i : c.implementing) p = Math.max(p, end(i));
			return p;
		}

		String dedent(String s) {
			return Arrays.stream(s.split("\n", -1)).map(l -> l.startsWith("\t") ? l.substring(1) : l).collect(Collectors.joining("\n"));
		}

		String anonymous(JCClassDecl def, String superName) {
			classStack.push(def.sym);
			StringBuilder b = new StringBuilder("class extends " + superName + " {");
			int pos = src.indexOf('{', start(def)) + 1;
			for (JCTree m : def.defs) {
				if (m instanceof JCMethodDecl && (((JCMethodDecl) m).mods.flags & Flags.GENERATEDCONSTR) != 0) continue;
				if (m instanceof JCMethodDecl && ((JCMethodDecl) m).name.toString().equals("<init>")) continue;
				b.append(src, pos, start(m));
				if (m instanceof JCMethodDecl) b.append(genMethod((JCMethodDecl) m, false, false, ""));
				else if (m instanceof JCVariableDecl) b.append(genField((JCVariableDecl) m));
				else b.append(gen(m));
				pos = end(m);
			}
			b.append(src, pos, end(def));
			classStack.pop();
			return b.toString();
		}

		String genMethod(JCMethodDecl m, boolean isInterface, boolean isEnum, String className) {
			boolean ctor = m.name.toString().equals("<init>");
			returnTypes.push(m.restype == null ? null : m.restype.type);
			String params = m.params.stream().map(p -> ((p.mods.flags & Flags.VARARGS) != 0 ? "..." : "") + local(p.name.toString())).collect(Collectors.joining(", "));
			String result;
			if (ctor) {
				ClassSymbol owner = (ClassSymbol) m.sym.owner;
				long count = 0;
				for (Symbol s : owner.members().getSymbolsByName(m.name)) count++;
				if (count > 1) warn("CONSTRUCTOR OVERLOAD (" + m.params.stream().map(this::raw).collect(Collectors.joining(", ")) + ")", m);
				String body = gen(m.body);
				boolean hasSuper = owner.getSuperclass() instanceof Type.ClassType && !is(owner.getSuperclass(), "java.lang.Object");
				if (isEnum) {
					params = "enumName, ordinal" + (params.isEmpty() ? "" : ", " + params);
					body = "{\n\t\tsuper(enumName, ordinal);" + body.substring(1);
				} else {
					boolean calls = !m.body.stats.isEmpty() && TreeInfo.isSelfCall(m.body.stats.head);
					if (hasSuper && !(calls && start(m.body.stats.head) >= 0 && end(m.body.stats.head) > start(m.body.stats.head) && raw(m.body.stats.head).matches("(?s)(super|this)\\s*\\(.*")))
						body = "{\n\t\tsuper();" + body.substring(1);
					if (!hasSuper) body = body.replaceFirst("[ \t]*super\\(\\);\\s*\n", "");
				}
				result = "constructor(" + params + ") " + body;
			} else {
				boolean isStatic = m.sym.isStatic();
				String name = methodName(m.sym);
				if (m.body == null) {
					result = name + "(" + params + ") { throw new Error(\"" + (className.isEmpty() ? "" : className + ".") + name + "() has to be implemented.\"); }";
				} else {
					result = (isStatic ? "static " : "") + name + "(" + params + ") " + gen(m.body);
				}
			}
			returnTypes.pop();
			return result;
		}

		String genField(JCVariableDecl v) {
			String def = "null";
			Type t = v.vartype.type;
			if (t.isNumeric()) def = isChar(t) ? "\"\\0\"" : "0";
			else if (t.hasTag(TypeTag.BOOLEAN)) def = "false";
			String init = v.init == null ? def : coerce(v.init, t);
			boolean st = v.sym.isStatic();
			return (st ? "static " : "") + fieldName(v.sym) + " = " + init + ";";
		}

		//-----------------------------------------------------------------------------
		// Statements
		//-----------------------------------------------------------------------------
		String genVariable(JCVariableDecl v) {
			boolean isFinal = (v.sym != null) && (v.sym.flags() & (Flags.FINAL | Flags.EFFECTIVELY_FINAL)) != 0;
			String name = local(v.name.toString());
			boolean statement = src.substring(start(v), end(v)).endsWith(";");
			String kw = isFinal && v.init != null ? "const " : "let ";
			if (v.init == null) return kw + name + (statement ? ";" : "");
			int namePos = v.pos;
			String mid = src.substring(namePos + v.name.length(), start(v.init));
			return kw + name + mid + coerce(v.init, v.vartype != null ? v.vartype.type : null) + (statement ? ";" : "");
		}

		String genForEach(JCEnhancedForLoop f) {
			String it = gen(f.expr);
			return "for(const " + local(f.var.name.toString()) + " of " + it + ")" + src.substring(src.indexOf(')', end(f.expr)) + 1, start(f.body)) + gen(f.body);
		}

		String genCase(JCCase c) {
			if (c.getCaseKind() == CaseTree.CaseKind.RULE) { warn("arrow case", c); }
			String text = children(c);
			if (!c.labels.isEmpty() && c.labels.head instanceof JCExpression) {
				JCExpression e = (JCExpression) c.labels.head;
				Symbol s = TreeInfo.symbol(e);
				if (s != null && s.owner instanceof ClassSymbol && (s.flags() & Flags.ENUM) != 0) {
					String rawName = raw(e);
					String ref = classRef((ClassSymbol) s.owner, c) + "." + s.name;
					return src.substring(start(c), start(e)) + ref + afterLabel(c, e);
				}
			}
			return text;
		}

		String afterLabel(JCCase c, JCExpression e) {
			StringBuilder b = new StringBuilder();
			int pos = end(e);
			for (JCStatement s : c.stats) {
				b.append(src, pos, start(s)).append(gen(s));
				pos = end(s);
			}
			if (pos < end(c)) b.append(src, pos, end(c));
			return b.toString();
		}

		String genTry(JCTry t) {
			if (t.resources != null && !t.resources.isEmpty()) warn("try with resources", t);
			StringBuilder b = new StringBuilder("try " + gen(t.body));
			if (!t.catchers.isEmpty()) {
				String name = local(t.catchers.head.param.name.toString());
				boolean single = t.catchers.size() == 1 && isCatchAll(t.catchers.head);
				if (single) {
					b.append("catch(" + name + ") ").append(gen(t.catchers.head.body));
				} else {
					b.append("catch(" + name + ") {\n");
					boolean first = true, all = false;
					for (JCCatch c : t.catchers) {
						String body = gen(c.body);
						String n2 = local(c.param.name.toString());
						if (!n2.equals(name)) warn("catch variable names differ", c);
						String cond = isCatchAll(c) ? null : catchCondition(c, name);
						if (cond == null) { b.append(first ? "" : " else ").append(body); all = true; }
						else b.append(first ? "" : "else ").append("if(" + cond + ") ").append(body);
						first = false;
					}
					if (!all) b.append("else { throw " + name + "; }");
					b.append("\n}");
				}
			}
			if (t.finalizer != null) b.append(" finally ").append(gen(t.finalizer));
			return b.toString();
		}

		boolean isCatchAll(JCCatch c) { return is(c.param.vartype.type, "java.lang.Exception") || is(c.param.vartype.type, "java.lang.Throwable"); }

		String catchCondition(JCCatch c, String name) {
			List<JCExpression> alts = c.param.vartype instanceof JCTypeUnion ? ((JCTypeUnion) c.param.vartype).alternatives : List.of(c.param.vartype);
			return alts.stream().map(a -> name + " instanceof " + classRef((ClassSymbol) a.type.tsym, c)).collect(Collectors.joining(" || "));
		}

		//-----------------------------------------------------------------------------
		// Expressions
		//-----------------------------------------------------------------------------
		String genLiteral(JCLiteral l) {
			String r = raw(l);
			if (r.startsWith("\"\"\"")) {
				String v = (String) l.getValue();
				return "`" + v.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${").replace("\r", "\\r") + "`";
			}
			if (l.typetag == TypeTag.LONG) return r.replaceAll("[lL]$", "");
			if (l.typetag == TypeTag.FLOAT) return "Math.fround(" + r.replaceAll("[fF]$", "") + ")";
			if (l.typetag == TypeTag.DOUBLE) return r.replaceAll("[dD]$", "");
			if (r.startsWith("\"") && r.matches("(?s).*\\\\[0-7].*")) warn("octal escape " + r, l);
			return r;
		}

		String genIdent(JCIdent i) {
			Symbol s = i.sym;
			String n = i.name.toString();
			if (n.equals("this") || n.equals("super")) return n;
			if (s instanceof ClassSymbol) return classRef((ClassSymbol) s, i);
			if (s instanceof VarSymbol) {
				if (s.owner instanceof ClassSymbol) return owner(s, i) + fieldName((VarSymbol) s);
				return local(n);
			}
			if (s instanceof MethodSymbol) return owner(s, i) + n;
			return n;
		}

		String owner(Symbol s, Tree at) {
			ClassSymbol o = (ClassSymbol) s.owner;
			if (s.isStatic()) return classRef(o, at) + ".";
			ClassSymbol cur = classStack.peek();
			if (cur == null || cur.isSubClass(o, (com.sun.tools.javac.code.Types) typesImpl())) return "this.";
			warn("OUTER INSTANCE access " + s + " of " + o.getSimpleName(), at);
			return "outer.";
		}

		String genSelect(JCFieldAccess f) {
			Symbol s = f.sym;
			String n = f.name.toString();
			if (s instanceof ClassSymbol) return classRef((ClassSymbol) s, f);
			if (n.equals("this")) { warn("OUTER INSTANCE " + raw(f), f); return "outer"; }
			if (n.equals("class")) return gen(f.selected);
			if (n.equals("length") && f.selected.type instanceof Type.ArrayType) return gen(f.selected) + ".length";
			if (s instanceof VarSymbol) {
				if (s.isStatic()) return classRefFor(f.selected, s, f) + "." + fieldName((VarSymbol) s);
				return gen(f.selected) + ws(f) + "." + fieldName((VarSymbol) s);
			}
			return gen(f.selected) + ws(f) + "." + n;
		}

		String classRefFor(JCExpression selected, Symbol s, Tree at) {
			Symbol sel = TreeInfo.symbol(selected);
			if (sel instanceof ClassSymbol) return classRef((ClassSymbol) sel, at);
			return classRef((ClassSymbol) s.owner, at);
		}

		/** White space and comments between the selected expression and the dot. */
		String ws(JCFieldAccess f) {
			int dot = src.lastIndexOf('.', end(f) - f.name.length());
			String w = dot > end(f.selected) ? src.substring(end(f.selected), dot) : "";
			return w;
		}

		String args(JCMethodInvocation c, MethodSymbol m) {
			Type.MethodType mt = c.meth.type instanceof Type.MethodType ? (Type.MethodType) c.meth.type : null;
			return argList(c.args, m, mt, c.varargsElement, end(c.meth), end(c));
		}

		String argList(com.sun.tools.javac.util.List<JCExpression> args, MethodSymbol m, Type.MethodType mt, Type varargs, int from, int to) {
			StringBuilder b = new StringBuilder("(");
			List<Type> ps = mt != null ? new ArrayList<>(mt.argtypes) : new ArrayList<>();
			int open = src.indexOf('(', from);
			int pos = open + 1;
			int i = 0;
			for (JCExpression a : args) {
				Type p = null;
				if (m != null && m.isVarArgs() && i >= ps.size() - 1) {
					p = varargs != null ? varargs : null;
					b.append(src, pos, start(a));
					if (varargs == null && i == ps.size() - 1) b.append("...");
				} else {
					if (i < ps.size()) p = ps.get(i);
					b.append(src, pos, start(a));
				}
				b.append(coerce(a, p));
				pos = end(a);
				i++;
			}
			b.append(src, pos, to);
			return b.toString();
		}

		String genInvocation(JCMethodInvocation c) {
			Symbol sym = TreeInfo.symbol(c.meth);
			if (!(sym instanceof MethodSymbol)) { warn("unresolved call " + raw(c), c); return children(c); }
			MethodSymbol m = (MethodSymbol) sym;
			String name = m.name.toString();
			if (name.equals("<init>")) {
				if (raw(c.meth).equals("this")) warn("CONSTRUCTOR CHAIN " + raw(c), c);
				return raw(c.meth) + args(c, m);
			}
			ClassSymbol owner = (ClassSymbol) m.owner;
			String ofq = owner.getQualifiedName().toString();
			JCExpression recv = c.meth instanceof JCFieldAccess ? ((JCFieldAccess) c.meth).selected : null;
			Type rt = recv == null ? null : recv.type;
			boolean staticRecv = m.isStatic();

			if (!classMap.containsKey(ofq) || isRuntime(owner))
				external.computeIfAbsent(ofq, k -> new TreeSet<>()).add(name + "(" + m.params().stream().map(p -> simple(p.type)).collect(Collectors.joining(",")) + ")");

			// functional interfaces are plain functions in JS
			if (recv != null && isFunctional(rt) && !m.isStatic() && (m.flags() & Flags.DEFAULT) == 0) return gen(recv) + args(c, m);

			if (recv != null && !staticRecv) {
				String r = gen(recv);
				List<String> a = c.args.stream().map(x -> gen(x)).collect(Collectors.toList());
				if (isString(rt)) {
					String wsp = ws((JCFieldAccess) c.meth);
					switch (name) {
						case "length": return r + ".length";
						case "isEmpty": return "(" + r + ".length === 0)";
						case "equals":
							if (isString(c.args.head.type)) return "(" + r + " === " + a.get(0) + ")";
							return helper("equals") + "(" + r + ", " + a.get(0) + ")";
						case "contains": return r + wsp + ".includes(" + a.get(0) + ")";
						case "equalsIgnoreCase": return helper("equalsIgnoreCase") + "(" + r + ", " + a.get(0) + ")";
						case "trim": return r + wsp + ".trim()";
						case "toString": return r;
						case "replace": return r + wsp + ".replaceAll(" + a.get(0) + ", " + (c.args.tail.head instanceof JCLiteral && !a.get(1).contains("$") ? a.get(1) : "() => " + a.get(1)) + ")";
						case "replaceAll": case "replaceFirst": case "matches": case "split": {
							importName(new String[] { "src/runtime/java/JavaRegex.js", "JavaRegex" });
							return "JavaRegex." + name + "(" + r + ", " + String.join(", ", a) + ")";
						}
						case "compareTo": return helper("compareStrings") + "(" + r + ", " + a.get(0) + ")";
						case "toCharArray": return r + ".split(\"\")";
						case "hashCode": return helper("hashCode") + "(" + r + ")";
						case "strip": return r + wsp + ".trim()";
						case "charAt": case "substring": case "indexOf": case "lastIndexOf": case "startsWith": case "endsWith": case "toLowerCase": case "toUpperCase": case "concat": case "repeat":
							return r + wsp + "." + name + args(c, m);
						default: warn("String." + name, c);
					}
				}
				if (name.equals("length") && (is(rt, "java.lang.StringBuilder") || is(rt, "java.lang.StringBuffer"))) return r + ".length()";
				if (isBoxedOrNumber(rt)) {
					switch (name) {
						case "equals": case "compareTo": return helper(name.equals("equals") ? "equals" : "compare") + "(" + r + ", " + a.get(0) + ")";
						case "toString": return isFloating(rt) ? doubleToString(r) : helper("toString") + "(" + r + ")";
						case "hashCode": return helper("hashCode") + "(" + r + ")";
						case "intValue": case "longValue": case "doubleValue": case "floatValue": case "shortValue": case "byteValue": case "booleanValue": case "charValue":
							if (rt.isPrimitive() || (name.equals("doubleValue") && isFloating(rt)) || (name.equals("intValue") && is(rt, "java.lang.Integer")) || (name.equals("longValue") && isIntegral(rt)) || name.equals("booleanValue")) return r;
							return helper(name) + "(" + r + ")";
						default: warn("Number." + name, c);
					}
				}
				if (name.equals("equals") && c.args.size() == 1 && !raw(recv).equals("super")) {
					if (rt.tsym != null && (rt.tsym.flags() & Flags.ENUM) != 0) return "(" + r + " === " + a.get(0) + ")";
					return helper("equals") + "(" + r + ", " + a.get(0) + ")";
				}
				if (name.equals("getClass")) return r + ".constructor";
				if (is(rt, "java.lang.Class")) {
					if (name.equals("getSimpleName") || name.equals("getName")) return r + ".name";
				}
				if (name.equals("hashCode")) return helper("hashCode") + "(" + r + ")";
				if (name.equals("getMessage") || name.equals("getLocalizedMessage")) return r + ".message";
				if (name.equals("remove") && c.args.size() == 1 && ofq.startsWith("java.util.") && simple(m.params().head.type).equals("int")) return r + ".removeAt" + args(c, m);
				return r + ws((JCFieldAccess) c.meth) + "." + name + args(c, m);
			}

			if (staticRecv) {
				List<String> a = c.args.stream().map(x -> gen(x)).collect(Collectors.toList());
				if (ofq.equals("java.lang.String")) {
					if (name.equals("valueOf")) return isFloating(c.args.head.type) ? doubleToString(a.get(0)) : helper("toString") + "(" + a.get(0) + ")";
					if (name.equals("join")) return helper("join") + args(c, m);
					if (name.equals("format")) return helper("format") + args(c, m);
				}
				if ((ofq.equals("java.lang.Double") || ofq.equals("java.lang.Float")) && name.equals("toString")) return doubleToString(a.get(0));
				if ((ofq.equals("java.lang.Integer") || ofq.equals("java.lang.Long") || ofq.equals("java.lang.Double") || ofq.equals("java.lang.Boolean")) && name.equals("valueOf") && !isString(c.args.head.type)) return a.get(0);
				String cls = recv != null ? classRefFor(recv, m, c) : classRef(owner, c);
				String wsp = recv != null ? ws((JCFieldAccess) c.meth) : "";
				return cls + wsp + "." + name + args(c, m);
			}
			return gen(c.meth) + args(c, m);
		}

		String doubleToString(String s) {
			importName(new String[] { "src/runtime/java/JavaDouble.js", "JavaDouble" });
			return "JavaDouble.toString(" + s + ")";
		}

		String genNew(JCNewClass n) {
			if (n.def != null) {
				Type st = n.clazz.type;
				if (isFunctional(st)) {
					JCMethodDecl only = null;
					int count = 0;
					for (JCTree d : n.def.defs)
						if (d instanceof JCMethodDecl && !((JCMethodDecl) d).name.toString().equals("<init>")) { only = (JCMethodDecl) d; count++; }
					if (count == 1) {
						returnTypes.push(only.restype.type);
						String ps = only.params.stream().map(p -> local(p.name.toString())).collect(Collectors.joining(", "));
						String r = "(" + ps + ") => " + gen(only.body);
						returnTypes.pop();
						return r;
					}
				}
				warn("anonymous class of " + st.tsym.getSimpleName(), n);
				String base = classRef((ClassSymbol) st.tsym, n);
				return "new (" + anonymous(n.def, base) + ")" + argList(n.args, null, null, null, end(n.clazz), src.indexOf(')', n.args.isEmpty() ? end(n.clazz) : end(n.args.last())) + 1);
			}
			ClassSymbol c = (ClassSymbol) n.clazz.type.tsym;
			String fq = c.getQualifiedName().toString();
			if (!classMap.containsKey(fq) || isRuntime(c))
				external.computeIfAbsent(fq, k -> new TreeSet<>()).add("<new>(" + n.args.stream().map(a -> simple(a.type)).collect(Collectors.joining(",")) + ")");
			else {
				int count = 0;
				for (Symbol s : c.members().getSymbolsByName(n.constructor.name)) count++;
				if (count > 1) overloadInfo.add("new " + c.getSimpleName() + "(" + ((MethodSymbol) n.constructor).params().stream().map(p -> simple(p.type)).collect(Collectors.joining(", ")) + ")");
			}
			if (fq.equals("java.lang.String")) return n.args.isEmpty() ? "\"\"" : gen(n.args.head);
			Type.MethodType mt = n.constructorType instanceof Type.MethodType ? (Type.MethodType) n.constructorType : null;
			return "new " + classRef(c, n) + argList(n.args, (MethodSymbol) n.constructor, mt, n.varargsElement, end(n.clazz), end(n));
		}

		String genNewArray(JCNewArray a) {
			if (a.elems != null) {
				if (a.elems.isEmpty()) return "[]";
				int open = src.indexOf('{', a.elemtype == null ? start(a) : end(a.elemtype));
				StringBuilder b = new StringBuilder("[");
				int pos = open + 1;
				for (JCExpression e : a.elems) { b.append(src, pos, start(e)).append(coerce(e, ((Type.ArrayType) a.type).elemtype)); pos = end(e); }
				b.append(src, pos, end(a) - 1).append("]");
				return b.toString();
			}
			String fill = a.elemtype.type.isNumeric() ? "0" : a.elemtype.type.hasTag(TypeTag.BOOLEAN) ? "false" : "null";
			if (a.dims.size() > 1) warn("multi dimension array", a);
			return "new Array(" + gen(a.dims.head) + ").fill(" + fill + ")";
		}

		String genLambda(JCLambda l) {
			String ps = l.params.stream().map(p -> local(p.name.toString())).collect(Collectors.joining(", "));
			returnTypes.push(null);
			String b = "(" + ps + ") => " + gen(l.body);
			returnTypes.pop();
			return b;
		}

		String genCast(JCTypeCast c) {
			Type t = c.clazz.type;
			Type e = c.expr.type;
			String x = gen(c.expr);
			if (t.isPrimitive()) {
				if (isIntegral(t) && (isFloating(e) || is(e, "java.lang.Object") || is(e, "java.lang.Number"))) return "Math.trunc(" + x + ")";
				if (isIntegral(t) && isChar(e)) { warn("char to int " + raw(c), c); return "(" + x + ").charCodeAt(0)"; }
				if (isChar(t) && !isChar(e)) { warn("int to char " + raw(c), c); return "String.fromCharCode(" + x + ")"; }
				if (t.hasTag(TypeTag.FLOAT)) return "Math.fround(" + x + ")";
				return x;
			}
			if (isFloating(t) && !isFloating(e)) return helper("doubleValue") + "(" + x + ")";
			return x;
		}

		String genInstanceOf(JCInstanceOf i) {
			Type t = i.pattern.type;
			if (i.pattern instanceof JCBindingPattern) warn("instanceof with binding " + raw(i), i);
			String x = gen(i.expr);
			if (isString(t)) return "(typeof " + x + " === \"string\")";
			if (is(t, "java.lang.Boolean")) return "(typeof " + x + " === \"boolean\")";
			if (isBoxedOrNumber(t)) { warn("instanceof number " + raw(i), i); return helper("isNumber") + "(" + x + ")"; }
			return x + " instanceof " + classRef((ClassSymbol) types.erasure(t).accept(new javax.lang.model.util.SimpleTypeVisitor9<Symbol, Void>() {
				@Override public Symbol visitDeclared(javax.lang.model.type.DeclaredType d, Void v) { return (Symbol) d.asElement(); }
			}, null), i);
		}

		String stringOperand(JCExpression e) {
			String x = gen(e);
			if (isFloating(e.type)) return doubleToString(x);
			return x;
		}

		String genBinary(JCBinary b) {
			Tree.Kind k = b.getKind();
			boolean str = isString(b.type) && k == Tree.Kind.PLUS;
			String l = str ? stringOperand(b.lhs) : gen(b.lhs);
			String r = str ? stringOperand(b.rhs) : gen(b.rhs);
			String mid = between(b.lhs, b.rhs);
			if (str) {
				if (b.lhs instanceof JCBinary && !(isString(b.lhs.type))) l = l.startsWith("(") ? l : "(" + l + ")";
				if (isChar(b.lhs.type) && isChar(b.rhs.type)) warn("char+char", b);
			}
			if (k == Tree.Kind.EQUAL_TO || k == Tree.Kind.NOT_EQUAL_TO) {
				boolean isNull = b.rhs.type.hasTag(TypeTag.BOT) || b.lhs.type.hasTag(TypeTag.BOT);
				if (!isNull) mid = mid.replace("==", "===").replace("!=", "!==");
				if (isChar(b.lhs.type) != isChar(b.rhs.type) && !isNull) warn("char compare " + raw(b), b);
			}
			if (!str && (isChar(b.lhs.type) || isChar(b.rhs.type)) && k != Tree.Kind.EQUAL_TO && k != Tree.Kind.NOT_EQUAL_TO) warn("char arithmetic " + raw(b), b);
			if (k == Tree.Kind.DIVIDE && isIntegral(b.lhs.type) && isIntegral(b.rhs.type)) return "Math.trunc(" + l + mid + r + ")";
			if (k == Tree.Kind.MULTIPLY && b.type.hasTag(TypeTag.INT) && !(b.rhs instanceof JCLiteral) && !(b.lhs instanceof JCLiteral)) warn("int multiply (overflow?) " + raw(b), b);
			if (Set.of(Tree.Kind.LEFT_SHIFT, Tree.Kind.RIGHT_SHIFT, Tree.Kind.UNSIGNED_RIGHT_SHIFT, Tree.Kind.XOR).contains(k)) warn("bit operation " + raw(b), b);
			return l + mid + r;
		}

		String genAssignOp(JCAssignOp a) {
			Tree.Kind k = a.getKind();
			String l = gen(a.lhs), r = gen(a.rhs);
			if (isString(a.lhs.type)) return l + between(a.lhs, a.rhs) + stringOperand(a.rhs);
			if (isIntegral(a.lhs.type)) {
				if (k == Tree.Kind.DIVIDE_ASSIGNMENT) return l + " = Math.trunc(" + l + " / " + r + ")";
				if (isFloating(a.rhs.type)) { warn("narrowing " + raw(a), a); return l + " = Math.trunc(" + l + " " + between(a.lhs, a.rhs).trim().replace("=", "") + " " + r + ")"; }
			}
			return l + between(a.lhs, a.rhs) + r;
		}
	}
}
