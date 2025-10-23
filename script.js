window.onload = () => {
  const params = new URL(window.location.href).searchParams;
  const paramUserList = params.has("userList") ? params.get("userList") : "";
  const paramTaskList = params.has("taskList") ? params.get("taskList") : "";
  const paramLimitTime = params.has("limitTime")
    ? params.get("limitTime")
    : 600;
  const paramWholeLimitTime = params.has("wholeLimitTime")
    ? params.get("wholeLimitTime")
    : 60 * 60 * 24 * 365 * 1000;

  reflectQuery(
    paramUserList,
    paramTaskList,
    paramLimitTime,
    paramWholeLimitTime
  );

  const userList = loadUserList(paramUserList);
  const taskList = loadTaskList(paramTaskList);

  makeTable(userList, taskList);

  setTimeout(
    updateStatus,
    1,
    userList,
    taskList,
    paramLimitTime,
    paramWholeLimitTime
  );
  setInterval(
    updateStatus,
    60 * 1000,
    userList,
    taskList,
    paramLimitTime,
    paramWholeLimitTime
  );
};

function reflectQuery(userList, taskList, limitTime, wholeLimitTime) {
  document.getElementById("userList").innerHTML = userList;
  document.getElementById("taskList").innerHTML = taskList;
  document.getElementById("limitTime").value = limitTime;
  document.getElementById("wholeLimitTime").value = wholeLimitTime;
}

function loadUserList(paramUserList) {
  let res = [];
  for (let user of paramUserList.split("\n")) {
    user = user.trim();
    if (user == "") continue;
    
    if (user.includes(",")) {
      const realName = user.split(",")[0].trim();
      const aojUserName = user.split(",")[1].trim();
      res.push({
        realName: realName,
        aojUserName: aojUserName
      });
    } else {
      // 後方互換性のため、カンマがない場合はAOJユーザ名のみとして扱う
      res.push({
        realName: user,
        aojUserName: user
      });
    }
  }
  return res;
}

function loadTaskList(paramTaskList) {
  let res = [];
  for (let task of paramTaskList.split("\n")) {
    if (task.trim() == "") continue;
    if (task.includes(",")) {
      const taskName = task.split(",")[0].trim();
      const taskUrl = task.split(",")[1].trim();
      res.push({
        taskName: taskName,
        taskUrl: taskUrl,
      });
    } else {
      const taskUrl = task.trim();
      res.push({
        taskName: getTaskId(taskUrl),
        taskUrl: taskUrl,
      });
    }
  }
  return res;
}

function getTaskId(url) {
  const tmp = url.split("/");
  return tmp[tmp.length - 1];
}

function getContestId(url) {
  const tmp = url.split("/");
  return tmp[tmp.length - 3];
}

function makeTable(userList, taskList) {
  const tHeader = document.getElementById("taskTableHeader");
  for (const task of taskList) {
    const th = document.createElement("th");
    th.style = "text-align: center";
    th.innerHTML += `<a href="${task.taskUrl}" target="_blank">${task.taskName}</a>`;
    tHeader.appendChild(th);
  }
  const tBody = document.getElementById("taskTableBody");
  for (const user of userList) {
    const tr = document.createElement("tr");
    const thUser = document.createElement("th");
    thUser.innerHTML = `<a href="https://onlinejudge.u-aizu.ac.jp/status/users/${user.aojUserName}/submissions/1" target="_blank">${user.realName}<div class="text-muted" style="font-size: 0.6rem;">${user.aojUserName}</div></a>`;
    thUser.classList.add("user");
    tr.appendChild(thUser);
    for (const task of taskList) {
      const td = document.createElement("td");
      td.style = "text-align: center";
      td.innerHTML = `<span></span>`;
      tr.appendChild(td);
    }
    tBody.appendChild(tr);
  }
}

function updateStatus(userList, taskList, paramLimitTime, paramWholeLimitTime) {
  for (let i = 0; i < userList.length; i++) {
    const user = userList[i];
    new Promise((resolve, reject) => {
      resolve(downloadSubmissions(user.aojUserName));
    }).then((submissions) => {
      const now = new Date();

      const wholeLastTimeTh =
        document.getElementById("taskTableBody").children[i].children[0];
      let wholeLastTime = 0;
      for (const submission of submissions) {
        wholeLastTime = Math.max(wholeLastTime, submission["epoch_second"]);
      }
      wholeLastTimeTh.classList.remove("table-danger");
      const wholeLastTimeTdD = new Date(0);
      wholeLastTimeTdD.setUTCSeconds(
        wholeLastTime > 0 ? wholeLastTime : 1000000000000000000
      );
      wholeLastTimeTh.children[0].children[0].innerHTML =
        wholeLastTime > 0
          ? now - wholeLastTimeTdD <= 1000 * 60 * 60 * 24
            ? getTimeD(wholeLastTimeTdD)
            : getDateYMD(wholeLastTimeTdD)
          : "";
      const elapsedTime = now - wholeLastTimeTdD;
      if (elapsedTime >= paramWholeLimitTime * 1000)
        wholeLastTimeTh.classList.add("table-danger");

      for (let j = 0; j < taskList.length; j++) {
        const task = taskList[j];
        const td =
          document.getElementById("taskTableBody").children[i].children[1 + j];
        let status = 0;
        let firstTime = 1000000000000000000;
        let lastTime = 0;
        for (const submission of submissions) {
          if (submission["problem_id"] != getTaskId(task.taskUrl)) continue;
          status = Math.max(status, submission["result"] == "AC" ? 2 : 1);
          firstTime = Math.min(firstTime, submission["epoch_second"]);
          lastTime = Math.max(lastTime, submission["epoch_second"]);
        }
        const firstTimeD = new Date(0);
        firstTimeD.setUTCSeconds(firstTime);
        const lastTimeD = new Date(0);
        lastTimeD.setUTCSeconds(lastTime);
        const elapsedTime = now - firstTimeD;
        td.classList.remove("table-warning", "table-success", "table-danger");
        if (status == 0) {
          td.children[0].innerHTML = "-";
        }
        if (status == 1) {
          td.children[0].innerHTML = "x";
          if (elapsedTime >= paramLimitTime * 1000)
            td.classList.add("table-danger");
          else td.classList.add("table-warning");
        }
        if (status == 2) {
          td.children[0].innerHTML = "o";
          td.classList.add("table-success");
        }
        if (1 <= status && status <= 2) {
          td.children[0].innerHTML += `<div class="text-muted" style="font-size: 0.6rem;">${now - firstTimeD <= 1000 * 60 * 60 * 24 ? getTimeD(firstTimeD) : getDateYMD(firstTimeD)}</div><div class="text-muted" style="font-size: 0.6rem;">${now - lastTimeD <= 1000 * 60 * 60 * 24 ? getTimeD(lastTimeD) : getDateYMD(lastTimeD)}</div>`;
        }
      }
    });
  }
}

function getTimeD(date) {
  return (
    ("0" + date.getHours()).slice(-2) +
    ":" +
    ("0" + date.getMinutes()).slice(-2) +
    ":" +
    ("0" + date.getSeconds()).slice(-2)
  );
}

function getDateYMD(date) {
  const year = date.getFullYear();
  const month = ("0" + (date.getMonth() + 1)).slice(-2);
  const day = ("0" + date.getDate()).slice(-2);
  return `${year}/${month}/${day}`;
}

function getTime(t) {
  return (
    Math.floor(t / 3600) +
    "h " +
    ("0" + (Math.floor(t / 60) % 60)).slice(-2) +
    "m " +
    ("0" + (t % 60)).slice(-2) +
    "s"
  );
}

async function downloadSubmissions(userId) {
  let req = new XMLHttpRequest();
  req.open(
    "GET",
    `https://judgeapi.u-aizu.ac.jp/submission_records/users/${userId}?size=99999999`,
    false
  );
  req.send(null);
  let submissions = JSON.parse(req.responseText);

  // AOJのデータ形式をAtCoderライクに変換
  return submissions.map((submission) => ({
    problem_id: submission.problemId,
    result: submission.status === 4 ? "AC" : "WA",
    epoch_second: Math.floor(
      new Date(submission.submissionDate).getTime() / 1000
    ),
  }));
}
