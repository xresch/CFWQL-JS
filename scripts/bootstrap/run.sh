#!/bin/sh
# Runs the bootstrap conversion. Output goes to .tools/gen, never to src.
# Usage: sh run.sh <repositoryRoot as drive path, e.g. C:/dev/CoreFramework>
R="$1"
T="$R/queryJS/.tools"
"$T/node-v26.15.1-win-x64/node.exe" "$R/queryJS/scripts/bootstrap/make-mapping.mjs" "$R" "$T/ref/xrutils" "$T/mapping.txt"
java -Xmx2g \
	--add-exports jdk.compiler/com.sun.tools.javac.tree=ALL-UNNAMED \
	--add-exports jdk.compiler/com.sun.tools.javac.code=ALL-UNNAMED \
	--add-exports jdk.compiler/com.sun.tools.javac.util=ALL-UNNAMED \
	--add-exports jdk.compiler/com.sun.tools.javac.api=ALL-UNNAMED \
	--add-opens jdk.compiler/com.sun.tools.javac.api=ALL-UNNAMED \
	"$R/queryJS/scripts/bootstrap/Java2JS.java" \
	"$R/target/classes;$R/target/test-classes;$R/target/CFWServer/lib/*;$T/ref/junit-api.jar;$T/ref/apiguardian.jar;$T/ref/opentest4j.jar" \
	"$T/mapping.txt" "$T/gen2"
