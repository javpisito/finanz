use tauri_plugin_sql::{Migration, MigrationKind};

/// Migraciones de la base `finanzas.db`, en orden. Nunca editar una ya publicada:
/// los cambios de esquema van en una migración nueva.
fn migrations() -> Vec<Migration> {
  vec![Migration {
    version: 1,
    description: "esquema inicial y datos de arranque",
    sql: include_str!("../migrations/0001_init.sql"),
    kind: MigrationKind::Up,
  },
  Migration {
    version: 2,
    description: "deudas, pagos fijos y lo que me deben",
    sql: include_str!("../migrations/0002_debts.sql"),
    kind: MigrationKind::Up,
  },
  Migration {
    version: 3,
    description: "categoria de salario generica",
    sql: include_str!("../migrations/0003_generic_salary.sql"),
    kind: MigrationKind::Up,
  },
  Migration {
    version: 4,
    description: "ingresos fijos (mensuales o quincenales)",
    sql: include_str!("../migrations/0004_recurring_incomes.sql"),
    kind: MigrationKind::Up,
  }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(
      tauri_plugin_sql::Builder::default()
        .add_migrations("sqlite:finanzas.db", migrations())
        .build(),
    )
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error al iniciar Mis Finanzas");
}
