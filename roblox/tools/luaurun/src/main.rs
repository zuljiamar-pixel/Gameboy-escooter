// Tiny Luau runner: `luaurun check <files...>` compiles each file (syntax check),
// `luaurun run <file>` executes a file with a minimal `require` by path.
use mlua::{Lua, Result, Value};
use std::{env, fs, path::PathBuf};

fn main() -> Result<()> {
    let args: Vec<String> = env::args().collect();
    let lua = Lua::new();
    match args.get(1).map(|s| s.as_str()) {
        Some("check") => {
            let mut bad = 0;
            for f in &args[2..] {
                let src = fs::read_to_string(f).expect("read");
                if let Err(e) = lua.load(&src).set_name(f).into_function() {
                    eprintln!("FEHLER {f}: {e}");
                    bad += 1;
                }
            }
            if bad > 0 { std::process::exit(1); }
            println!("{} Dateien ok", args.len() - 2);
        }
        Some("run") => {
            let file = PathBuf::from(&args[2]);
            let base = file.parent().unwrap().to_path_buf();
            let req = lua.create_function(move |lua, p: String| {
                let path = base.join(&p);
                let src = fs::read_to_string(&path)
                    .map_err(|e| mlua::Error::external(format!("{p}: {e}")))?;
                lua.load(&src).set_name(p).call::<Value>(())
            })?;
            lua.globals().set("requirePath", req)?;
            // loadWithEnv(path, env): Datei laden, mit eigener Umgebung (für Mock-Skripte)
            let lwe = lua.create_function(|lua, (p, env): (String, mlua::Table)| {
                let src = fs::read_to_string(&p)
                    .map_err(|e| mlua::Error::external(format!("{p}: {e}")))?;
                lua.load(&src).set_name(p).set_environment(env).into_function()
            })?;
            lua.globals().set("loadWithEnv", lwe)?;
            let src = fs::read_to_string(&file).expect("read");
            lua.load(&src).set_name(args[2].clone()).exec()?;
        }
        _ => eprintln!("usage: luaurun check|run ..."),
    }
    Ok(())
}
